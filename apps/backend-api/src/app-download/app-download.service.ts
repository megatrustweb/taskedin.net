import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import {
  publicAppDownloadRoutingConfigSchema,
  sanitizePublicHttpUrl,
  type AppDownloadMetricsResponse,
  type PublicAppDownloadOptionsResponse,
  type PublicAppDownloadScanResponse
} from "@taskedin/shared-types-validation";

import { PrismaService } from "../database/prisma.service.js";
import { isRouteReachablePage } from "../public/public-route-reachability.js";
import { classifyAppDownloadPlatform } from "./app-download-platform.js";

const pageWidgetSelect = {
  id: true,
  status: true,
  config: true,
  page: { select: { id: true, parentId: true, status: true } },
  widgetDefinition: { select: { key: true, status: true } },
  blockDefinition: { select: { status: true } }
} satisfies Prisma.PageWidgetSelect;

const templateSectionSelect = {
  id: true,
  status: true,
  config: true,
  blockDefinition: {
    select: {
      status: true,
      widgetDefinition: { select: { key: true, status: true } }
    }
  }
} satisfies Prisma.TemplateSectionSelect;

const blockDefinitionSelect = {
  id: true,
  status: true,
  defaultConfig: true,
  widgetDefinition: { select: { key: true, status: true } }
} satisfies Prisma.BlockDefinitionSelect;

type SectionRecord = Prisma.PageWidgetGetPayload<{ select: typeof pageWidgetSelect }>;
type TemplateSectionRecord = Prisma.TemplateSectionGetPayload<{
  select: typeof templateSectionSelect;
}>;
type BlockDefinitionRecord = Prisma.BlockDefinitionGetPayload<{
  select: typeof blockDefinitionSelect;
}>;

function objectValue(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function hasMobileShowcaseConfig(configValue: unknown): boolean {
  const config = objectValue(configValue);
  const presentation = objectValue(config?.presentation);
  return (
    presentation?.preset === "mobileShowcase" &&
    (presentation.widgetKey === undefined || presentation.widgetKey === "app_store_links")
  );
}

function hasActiveAppStoreRenderer(record: {
  status: string;
  widgetDefinition: { key: string; status: string };
}): boolean {
  return (
    record.status === "ACTIVE" &&
    record.widgetDefinition.status === "ACTIVE" &&
    record.widgetDefinition.key === "app_store_links"
  );
}

function isMetricTemplateSection(record: TemplateSectionRecord): boolean {
  return (
    hasActiveAppStoreRenderer({
      status: record.blockDefinition.status,
      widgetDefinition: record.blockDefinition.widgetDefinition
    }) &&
    record.status === "ACTIVE" &&
    hasMobileShowcaseConfig(record.config)
  );
}

function isMetricBlockDefault(record: BlockDefinitionRecord): boolean {
  return hasActiveAppStoreRenderer(record) && hasMobileShowcaseConfig(record.defaultConfig);
}

@Injectable()
export class AppDownloadService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async scan(pageWidgetId: string, userAgent?: string): Promise<PublicAppDownloadScanResponse> {
    const destinations = await this.resolveDestinations(pageWidgetId);
    const platform = classifyAppDownloadPlatform(userAgent);
    const lastScannedAt = new Date();
    const platformCounter = `${platform}Scans` as const;

    try {
      await this.prisma.appDownloadQrMetric.upsert({
        where: { pageWidgetId },
        create: {
          pageWidgetId,
          totalScans: 1,
          iosScans: platform === "ios" ? 1 : 0,
          androidScans: platform === "android" ? 1 : 0,
          otherScans: platform === "other" ? 1 : 0,
          lastScannedAt
        },
        update: {
          totalScans: { increment: 1 },
          [platformCounter]: { increment: 1 },
          lastScannedAt
        }
      });
    } catch {
      throw new ServiceUnavailableException("The app download scan could not be recorded.");
    }

    return {
      platform,
      destinationUrl:
        platform === "ios"
          ? destinations.iosUrl
          : platform === "android"
            ? destinations.androidUrl
            : null,
      ...destinations
    };
  }

  async options(pageWidgetId: string): Promise<PublicAppDownloadOptionsResponse> {
    return this.resolveDestinations(pageWidgetId);
  }

  async metrics(subjectId: string): Promise<AppDownloadMetricsResponse> {
    const pageWidget = await this.prisma.pageWidget.findUnique({
      where: { id: subjectId },
      select: pageWidgetSelect
    });

    if (pageWidget) {
      if (
        pageWidget.widgetDefinition.key !== "app_store_links" ||
        !hasMobileShowcaseConfig(pageWidget.config)
      ) {
        throw new NotFoundException("App download metrics were not found.");
      }

      const metric = await this.prisma.appDownloadQrMetric.findUnique({
        where: { pageWidgetId: subjectId },
        select: {
          totalScans: true,
          iosScans: true,
          androidScans: true,
          otherScans: true,
          lastScannedAt: true
        }
      });
      return {
        available: true,
        totalScans: metric?.totalScans ?? 0,
        iosScans: metric?.iosScans ?? 0,
        androidScans: metric?.androidScans ?? 0,
        otherScans: metric?.otherScans ?? 0,
        lastScannedAt: metric?.lastScannedAt?.toISOString() ?? null
      };
    }

    if (subjectId.endsWith("-defaults")) {
      const blockId = subjectId.slice(0, -"-defaults".length);
      const block = await this.prisma.blockDefinition.findUnique({
        where: { id: blockId },
        select: blockDefinitionSelect
      });
      if (block && isMetricBlockDefault(block)) return { available: false };
      throw new NotFoundException("App download metrics were not found.");
    }

    const templateSection = await this.prisma.templateSection.findUnique({
      where: { id: subjectId },
      select: templateSectionSelect
    });
    if (templateSection && isMetricTemplateSection(templateSection)) {
      return { available: false };
    }

    throw new NotFoundException("App download metrics were not found.");
  }

  private async resolveDestinations(
    pageWidgetId: string
  ): Promise<PublicAppDownloadOptionsResponse> {
    const section = await this.prisma.pageWidget.findUnique({
      where: { id: pageWidgetId },
      select: pageWidgetSelect
    });
    this.assertPublicMobileShowcase(section);

    const routePages = await this.prisma.page.findMany({
      where: { status: "PUBLISHED" },
      select: { id: true, parentId: true }
    });
    const pagesById = new Map(routePages.map((page) => [page.id, page]));
    const routePage = pagesById.get(section.page.id);
    if (!routePage || !isRouteReachablePage(routePage, pagesById)) {
      throw new NotFoundException("App download Section was not found.");
    }

    const config = objectValue(section.config);
    const routing = publicAppDownloadRoutingConfigSchema.safeParse({
      appStoreExternalLinkKey: config?.appStoreExternalLinkKey,
      googlePlayExternalLinkKey: config?.googlePlayExternalLinkKey
    });
    if (!routing.success) {
      throw new ServiceUnavailableException("App download destinations are unavailable.");
    }

    const externalLinks = await this.prisma.externalLink.findMany({
      where: {
        key: {
          in: [routing.data.appStoreExternalLinkKey, routing.data.googlePlayExternalLinkKey]
        }
      },
      select: { key: true, type: true, status: true, url: true }
    });
    const linksByKey = new Map(externalLinks.map((link) => [link.key, link]));
    const appStore = linksByKey.get(routing.data.appStoreExternalLinkKey);
    const googlePlay = linksByKey.get(routing.data.googlePlayExternalLinkKey);
    const iosUrl =
      appStore?.type === "APP_STORE" && appStore.status === "ACTIVE"
        ? sanitizePublicHttpUrl(appStore.url)
        : null;
    const androidUrl =
      googlePlay?.type === "GOOGLE_PLAY" && googlePlay.status === "ACTIVE"
        ? sanitizePublicHttpUrl(googlePlay.url)
        : null;
    if (!iosUrl || !androidUrl) {
      throw new ServiceUnavailableException("App download destinations are unavailable.");
    }

    return { iosUrl, androidUrl };
  }

  private assertPublicMobileShowcase(
    section: SectionRecord | null
  ): asserts section is SectionRecord {
    if (
      !section ||
      section.status !== "ACTIVE" ||
      section.page.status !== "PUBLISHED" ||
      section.widgetDefinition.status !== "ACTIVE" ||
      section.widgetDefinition.key !== "app_store_links" ||
      section.blockDefinition.status !== "ACTIVE" ||
      !hasMobileShowcaseConfig(section.config)
    ) {
      throw new NotFoundException("App download Section was not found.");
    }
  }
}
