import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException
} from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import { resolveRequestedLanguageFromPath } from "@taskedin/cms-page-builder-engine";
import {
  sanitizePublicInternalUrl,
  type SupportedLanguage
} from "@taskedin/shared-types-validation";
import { PrismaService } from "../database/prisma.service.js";
import { OdooQueueService } from "../odoo/odoo-queue.service.js";
import type { PublicBlogQueryDto, PublicServiceRequestDto } from "./dto/public.dto.js";
import { submitPricingQuote } from "./submit-pricing-quote.js";
import { submitContact } from "./submit-contact.js";
import { SystemMailer } from "../system-mail/system-mailer.js";
import { collectPublicMediaIds } from "./public-media.js";
import { loadPublicMedia } from "./public-media-loader.js";
import { loadPublicBootstrap } from "./public-bootstrap.js";
import { loadPublicBlog } from "./public-blog.js";
import { loadPublicFaqs, loadPublicOnboarding } from "./public-help.js";
import { loadPublicFeatures } from "./public-features.js";
import { projectPublicPage, safePageSelect } from "./public-page-projection.js";
import { loadPublicPagesTree, loadPublishedPage, normalizePath } from "./public-page-queries.js";
import { loadPublicPricing } from "./public-pricing.js";
import { PublicPopupService } from "./public-popup.service.js";
import { CaptchaVerifier } from "./captcha/captcha-verifier.js";
import {
  PUBLIC_BOOTSTRAP_CACHE_KEY,
  PublicReadCacheService
} from "../common/cache/public-read-cache.service.js";

function requestTypeSelect() {
  return {
    id: true,
    key: true,
    labelAr: true,
    labelEn: true
  } satisfies Prisma.RequestTypeSelect;
}

function publicRedirectSelect() {
  return {
    id: true,
    sourcePath: true,
    targetPath: true,
    statusCode: true,
    language: true
  } satisfies Prisma.PublicRedirectSelect;
}

type RequestTypeRow = Prisma.RequestTypeGetPayload<{
  select: ReturnType<typeof requestTypeSelect>;
}>;
type PublicRedirectRow = Prisma.PublicRedirectGetPayload<{
  select: ReturnType<typeof publicRedirectSelect>;
}>;

function projectPublicRequestType(row: RequestTypeRow) {
  return {
    id: row.id,
    key: row.key,
    labelAr: row.labelAr,
    labelEn: row.labelEn
  };
}

function projectPublicRedirect(row: PublicRedirectRow, targetPath: string) {
  return {
    id: row.id,
    sourcePath: row.sourcePath,
    targetPath,
    statusCode: row.statusCode === 302 ? 302 : 301,
    language: row.language
  };
}

// Coordinate cached site settings, page responses and form submissions for public routes.
@Injectable()
export class PublicService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(OdooQueueService)
    private readonly odooQueue: OdooQueueService,
    @Inject(PublicPopupService)
    private readonly publicPopups: PublicPopupService,
    @Inject(PublicReadCacheService)
    private readonly publicReadCache: PublicReadCacheService,
    @Inject(CaptchaVerifier)
    private readonly captchaVerifier: CaptchaVerifier,
    @Inject(SystemMailer) private readonly mail?: SystemMailer
  ) {}

  async bootstrap() {
    const bootstrap = await this.loadBootstrapContext();
    const media = await loadPublicMedia(this.prisma, bootstrap.mediaIds);
    return {
      ...bootstrap.response,
      media
    };
  }

  async pageByPath(path: string) {
    const bootstrap = await this.loadBootstrapContext();
    const route = resolveRequestedLanguageFromPath(
      normalizePath(path),
      bootstrap.response.defaultLanguage
    );
    const pageRow = await loadPublishedPage(this.prisma, route.pathSegments, route.language);

    if (!pageRow) {
      throw new NotFoundException("Published page was not found.");
    }

    const page = await projectPublicPage(pageRow, this.prisma);
    const mediaIds = collectPublicMediaIds(page, bootstrap.mediaIds);
    const [media, popups] = await Promise.all([
      loadPublicMedia(this.prisma, mediaIds),
      this.publicPopups.resolveForPage({
        pageId: page.id,
        language: route.language,
        defaultLanguage: bootstrap.response.defaultLanguage,
        routeCatalogue: bootstrap.response.routeCatalogue,
        externalLinks: bootstrap.response.externalLinks
      })
    ]);
    return {
      ...bootstrap.response,
      media,
      language: route.language,
      page,
      // Keep the single campaign wire format lean and support older clients.
      popup: popups[0] ?? null,
      ...(popups.length > 1 && { popups })
    };
  }

  async notFoundPage(language?: SupportedLanguage) {
    const bootstrap = await this.loadBootstrapContext();
    const pageRow = await this.prisma.page.findFirst({
      where: { purpose: "NOT_FOUND", status: "PUBLISHED" },
      select: safePageSelect()
    });

    if (!pageRow) {
      throw new NotFoundException("Published not-found page was not found.");
    }

    const page = await projectPublicPage(pageRow, this.prisma);
    const mediaIds = collectPublicMediaIds(page, bootstrap.mediaIds);
    return {
      ...bootstrap.response,
      language:
        language === "ar" || language === "en" ? language : bootstrap.response.defaultLanguage,
      media: await loadPublicMedia(this.prisma, mediaIds),
      page,
      popup: null
    };
  }

  pagesTree() {
    return loadPublicPagesTree(this.prisma);
  }

  features() {
    return loadPublicFeatures(this.prisma);
  }

  blog(query?: PublicBlogQueryDto) {
    return loadPublicBlog(this.prisma, query);
  }

  faqs() {
    return loadPublicFaqs(this.prisma);
  }

  onboarding() {
    return loadPublicOnboarding(this.prisma);
  }

  pricing() {
    return loadPublicPricing(this.prisma, (ids) => loadPublicMedia(this.prisma, ids));
  }

  async requestTypes() {
    const rows = await this.prisma.requestType.findMany({
      where: { isActive: true, key: { not: "pricing_quote" } },
      select: requestTypeSelect(),
      orderBy: { ordering: "asc" }
    });
    return rows.map(projectPublicRequestType);
  }

  async redirectByPath(path: string, language?: SupportedLanguage) {
    const normalizedPath = `/${normalizePath(path).join("/")}`.replace(/\/$/, "") || "/";
    const redirect = await this.prisma.publicRedirect.findFirst({
      where: {
        active: true,
        sourcePath: normalizedPath,
        OR: [
          { language: null },
          ...(language ? [{ language: language === "ar" ? ("AR" as const) : ("EN" as const) }] : [])
        ]
      },
      select: publicRedirectSelect(),
      orderBy: { updatedAt: "desc" }
    });
    if (!redirect) throw new NotFoundException("Redirect was not found.");
    const targetPath = sanitizePublicInternalUrl(redirect.targetPath);
    if (!targetPath) throw new NotFoundException("Redirect was not found.");
    return projectPublicRedirect(redirect, targetPath);
  }

  // Both submission paths verify the same captcha before creating a request.
  async createServiceRequest(dto: PublicServiceRequestDto, remoteIp?: string) {
    await this.verifyServiceRequestCaptcha(dto.captchaToken, remoteIp);
    if (dto.pricingPlanId !== undefined) {
      return submitPricingQuote(this.prisma, this.odooQueue, dto, this.mail);
    }
    return submitContact(this.prisma, this.odooQueue, dto, this.mail);
  }

  private async loadBootstrapContext() {
    return this.publicReadCache.getOrLoad(PUBLIC_BOOTSTRAP_CACHE_KEY, () =>
      loadPublicBootstrap(this.prisma, this.captchaVerifier)
    );
  }

  private async verifyServiceRequestCaptcha(token?: string, remoteIp?: string) {
    const verifier = await (this.captchaVerifier.resolve?.() ?? this.captchaVerifier);
    if (!verifier.enabled) return;
    if (verifier.publicConfig?.provider === "unavailable") {
      throw new ServiceUnavailableException("Verification is temporarily unavailable.");
    }
    if (!token?.trim()) {
      throw new BadRequestException("Unable to verify the request.");
    }

    const result = await verifier.verify({
      ...(remoteIp?.trim() ? { remoteIp: remoteIp.trim() } : {}),
      token: token.trim()
    });
    if (result.status === "rejected") {
      throw new BadRequestException("Unable to verify the request.");
    }
    if (result.status === "unavailable") {
      throw new ServiceUnavailableException("Unable to verify the request. Please try again.");
    }
  }
}
