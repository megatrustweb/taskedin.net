import { describe, expect, it, vi } from "vitest";
import { PublicWarmupManifestService } from "./public-warmup-manifest.service.js";
function fixture(defaultLanguage = "AR") {
  const row = (
    id: string,
    purpose: string,
    slugAr: string,
    slugEn: string,
    parentId: string | null = null,
    status = "PUBLISHED"
  ) => ({
    id,
    purpose,
    slugAr,
    slugEn,
    parentId,
    status,
    ordering: 0
  });
  const pages = [
    row("home", "HOME", "الرئيسية", "home"),
    row("pricing", "PRICING", "الأسعار", "pricing"),
    row("features", "FEATURES_INDEX", "المميزات", "features"),
    row("blogs", "BLOG_INDEX", "المدونات", "blogs"),
    row("feature1", "FEATURE_DETAIL", "مهام", "tasks", "features"),
    row("feature2", "FEATURE_DETAIL", "تقارير", "reports", "features"),
    row("post", "BLOG_POST", "خبر", "news", "blogs"),
    row("draft-parent", "STANDARD", "مسودة", "draft", null, "DRAFT"),
    row("hidden-child", "FEATURE_DETAIL", "مخفي", "hidden", "draft-parent"),
    row("missing-ar", "STANDARD", "", "only-english")
  ];
  const prisma = {
    siteSettings: { findUnique: vi.fn().mockResolvedValue({ defaultLanguage }) },
    page: { findMany: vi.fn().mockResolvedValue(pages) }
  };
  return { service: new PublicWarmupManifestService(prisma as never), prisma };
}
describe("purpose-driven warmup manifest", () => {
  it("orders bilingual Home, core indexes, then one dynamic detail sample of each type", async () => {
    const { service, prisma } = fixture();
    const result = await service.manifest();
    expect(result.routes).toHaveLength(12);
    expect(result.routes.slice(0, 2).map((r) => r.path)).toEqual(["/", "/en"]);
    expect(result.routes.map((r) => r.priority)).toEqual([1, 1, 2, 2, 2, 2, 2, 2, 3, 3, 3, 3]);
    expect(result.routes.filter((r) => r.purpose === "FEATURE_DETAIL").map((r) => r.path)).toEqual([
      "/المميزات/مهام",
      "/en/features/tasks"
    ]);
    const text = JSON.stringify(result);
    expect(text).not.toMatch(/widgets|media|SEO|staff|hidden|private|draft/);
    expect(Object.keys(prisma.page.findMany.mock.calls[0]?.[0].select)).not.toContain("sections");
  });
  it("uses current CMS default language and emits canonical secondary prefixes", async () => {
    const result = await fixture("EN").service.manifest();
    expect(result.routes.slice(0, 2).map((r) => r.path)).toEqual(["/ar", "/"]);
    expect(result.routes.find((r) => r.purpose === "PRICING" && r.language === "en")?.path).toBe(
      "/pricing"
    );
  });
  it("omits missing/unpublished content instead of inventing slugs or crossing locale fallback", async () => {
    const { service, prisma } = fixture();
    prisma.page.findMany.mockResolvedValueOnce([]);
    expect((await service.manifest()).routes).toEqual([]);
  });
});
