import { Inject, Injectable } from "@nestjs/common";
import { resolvePublicRoute } from "@taskedin/cms-page-builder-engine";
import {
  publicWarmupManifestSchema,
  isCanonicalPublicContentPath,
  type PublicWarmupManifest,
  type PublicWarmupRoute,
  type SupportedLanguage
} from "@taskedin/shared-types-validation";
import { PrismaService } from "../database/prisma.service.js";
import { pageTreeLocaleAvailability } from "./public-page-tree.js";
import { isRouteReachablePage } from "./public-route-reachability.js";

const purposeDefinitions = {
  HOME: { purpose: "HOME", priority: 1 },
  PRICING: { purpose: "PRICING", priority: 2 },
  FEATURES_INDEX: { purpose: "FEATURES", priority: 2 },
  BLOG_INDEX: { purpose: "BLOGS", priority: 2 },
  FEATURE_DETAIL: { purpose: "FEATURE_DETAIL", priority: 3 },
  BLOG_POST: { purpose: "BLOG_DETAIL", priority: 3 }
} as const;

@Injectable()
export class PublicWarmupManifestService {
  constructor(@Inject(PrismaService) private readonly prisma: PrismaService) {}
  async manifest(): Promise<PublicWarmupManifest> {
    const [settings, rows] = await Promise.all([
      this.prisma.siteSettings.findUnique({
        where: { singletonKey: "site" },
        select: { defaultLanguage: true }
      }),
      this.prisma.page.findMany({
        where: { status: "PUBLISHED", purpose: { not: "NOT_FOUND" } },
        select: {
          id: true,
          parentId: true,
          purpose: true,
          slugAr: true,
          slugEn: true,
          status: true
        },
        orderBy: [{ ordering: "asc" }, { id: "asc" }]
      })
    ]);
    const defaultLanguage = settings?.defaultLanguage === "EN" ? "en" : "ar";
    const pages = rows.filter(
      (page) => page.status === "PUBLISHED" && page.purpose !== "NOT_FOUND"
    );
    const pagesById = new Map(pages.map((page) => [page.id, page]));
    const routes: PublicWarmupRoute[] = [];
    const seen = new Set<string>();
    for (const [storedPurpose, definition] of Object.entries(purposeDefinitions)) {
      const candidates = pages.filter(
        (page) => page.purpose === storedPurpose && isRouteReachablePage(page, pagesById)
      );
      for (const language of ["ar", "en"] as const) {
        const page = candidates.find(
          (candidate) => pageTreeLocaleAvailability(candidate, pagesById)[language]
        );
        if (!page) continue;
        const parents: typeof pages = [];
        let parent = page.parentId ? pagesById.get(page.parentId) : undefined;
        while (parent) {
          parents.unshift(parent);
          parent = parent.parentId ? pagesById.get(parent.parentId) : undefined;
        }
        const path =
          page.purpose === "HOME"
            ? language === defaultLanguage
              ? "/"
              : "/" + language
            : resolvePublicRoute({
                defaultLanguage,
                targetLanguage: language as SupportedLanguage,
                page,
                parents
              }).path;
        if (!isCanonicalPublicContentPath(path) || seen.has(path)) continue;
        routes.push({ ...definition, path, language });
        seen.add(path);
      }
    }
    return publicWarmupManifestSchema.parse({
      version: 1,
      generatedAt: new Date().toISOString(),
      routes
    });
  }
}
