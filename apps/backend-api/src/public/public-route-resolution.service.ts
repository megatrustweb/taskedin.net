import { Inject, Injectable } from "@nestjs/common";
import { resolveRequestedLanguageFromPath } from "@taskedin/cms-page-builder-engine";
import {
  sanitizePublicInternalUrl,
  type PublicRouteResolution,
  type SupportedLanguage
} from "@taskedin/shared-types-validation";
import { PrismaService } from "../database/prisma.service.js";
import { publishedHomeWhere, publishedSegmentWhere } from "./public-route-lookup.js";
import { landingPath } from "../settings/landing-page.js";
import { siteOptions } from "../settings/site-settings.js";

function normalizedPath(input: string) {
  let path = input;
  try {
    path = decodeURI(input);
  } catch {
    /* Malformed paths do not match valid stored slugs. */
  }
  return path
    .split("?")[0]!
    .split("#")[0]!
    .split("/")
    .map((s) => s.trim())
    .filter(Boolean);
}

@Injectable()
export class PublicRouteResolutionService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}

  async resolve(input: string): Promise<PublicRouteResolution> {
    const segments = normalizedPath(input);
    const pathname = segments.length ? "/" + segments.join("/") : "/";
    const settings = await this.prisma.siteSettings.findUnique({
      where: { singletonKey: "site" },
      select: {
        defaultLanguage: true,
        settingsJson:
          segments.length === 0 || (segments.length === 1 && ["en", "ar"].includes(segments[0]!))
      }
    });
    const defaultLanguage = settings?.defaultLanguage === "EN" ? "en" : "ar";
    const route = resolveRequestedLanguageFromPath(segments, defaultLanguage);
    if (!route.pathSegments.length && settings?.settingsJson) {
      const id = siteOptions(settings.settingsJson).landingPageId;
      const target = id && (await landingPath(this.prisma, id, route.language, defaultLanguage));
      if (target)
        return { kind: "redirect", targetPath: target, statusCode: 307, preserveSearch: true };
    }
    const redirect = await this.prisma.publicRedirect.findFirst({
      where: {
        active: true,
        sourcePath: pathname,
        OR: [{ language: null }, { language: route.language === "ar" ? "AR" : "EN" }]
      },
      select: { targetPath: true, statusCode: true, aliasPageId: true },
      orderBy: { updatedAt: "desc" }
    });
    const targetPath = sanitizePublicInternalUrl(redirect?.targetPath);
    if (redirect?.aliasPageId && (await this.exists(route.pathSegments, route.language))) {
      return { kind: "found", pathname, language: route.language };
    }
    if (redirect && targetPath && [301, 302, 307, 308].includes(redirect.statusCode)) {
      return {
        kind: "redirect",
        targetPath,
        ...(redirect.aliasPageId ? { preserveSearch: true as const } : {}),
        statusCode: redirect.statusCode as 301 | 302 | 307 | 308
      };
    }
    if (await this.exists(route.pathSegments, route.language)) {
      return { kind: "found", pathname, language: route.language };
    }
    if (!route.explicitLanguagePrefix && segments.length) {
      const secondary = defaultLanguage === "ar" ? "en" : "ar";
      if (await this.exists(segments, secondary)) {
        return {
          kind: "redirect",
          targetPath: "/" + secondary + pathname,
          statusCode: 307,
          preserveSearch: true
        };
      }
    }
    return { kind: "missing", language: route.language };
  }

  private async exists(segments: string[], language: SupportedLanguage) {
    if (!segments.length)
      return !!(await this.prisma.page.findFirst({
        where: publishedHomeWhere,
        select: { id: true }
      }));
    let parentId: string | null = null;
    for (const segment of segments) {
      const row: { id: string } | null = await this.prisma.page.findFirst({
        where: publishedSegmentWhere(parentId, segment, language),
        select: { id: true }
      });
      if (!row) return false;
      parentId = row.id;
    }
    return true;
  }
}
