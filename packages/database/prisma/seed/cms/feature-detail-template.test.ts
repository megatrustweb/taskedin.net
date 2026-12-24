import { describe, expect, it, vi } from "vitest";
import { publicFeatureDetailSeeds } from "../public-feature-details.ts";
import { syncTemplateCatalog } from "./composition-seed.ts";

const bindings = {
  pages: new Map(
    publicFeatureDetailSeeds.map(({ pageKey, key }) => [pageKey, { id: `id-${key}` }])
  ),
  mediaIds: {
    "home-hero-browser": "11111111-1111-4111-8111-111111111111",
    "home-showcase-card-1": "22222222-2222-4222-8222-222222222222",
    "home-showcase-card-2": "33333333-3333-4333-8333-333333333333",
    "home-showcase-card-3": "44444444-4444-4444-8444-444444444444"
  }
};

function catalogue() {
  const createMany = vi.fn();
  const templates = ["feature_detail_template", "feature_detail_template_v2"].map((key) => ({
    id: key,
    key,
    revision: 1,
    purpose: "FEATURE_DETAIL",
    _count: { sections: 0 },
    sourcePages: []
  }));
  const prisma = {
    template: { findMany: vi.fn().mockResolvedValue(templates) },
    templateSection: { create: vi.fn(), createMany },
    blockDefinition: {
      findUniqueOrThrow: vi.fn(async ({ where }: { where: { key: string } }) => ({ id: where.key }))
    }
  };
  return { prisma, createMany, templates };
}

describe("initial feature template content", () => {
  it("uses bilingual product examples and the current catalogue IDs in both snapshots", async () => {
    const { prisma, createMany } = catalogue();
    await syncTemplateCatalog(prisma, new Map(), bindings);
    const [v1, v2] = createMany.mock.calls.map(([arg]) => arg.data);
    expect(v1).toHaveLength(7);
    expect(v2).toHaveLength(4);
    for (const sections of [v1, v2]) {
      expect(JSON.stringify(sections)).not.toMatch(
        /draft|TBD|\bCMS\b|add content|مسودة|أضف المحتوى/i
      );
      expect(sections[0].config).toMatchObject({
        featureDetailLayout: "v1",
        featureDetail: {},
        primaryCtaExternalLinkKey: "free_trial",
        secondaryCtaLink: "/pricing"
      });
      expect(sections[0].config.featureDetail).not.toHaveProperty("mediaId");
      expect(sections.at(-1).config.secondaryCtaLink).toBe("/contact-us");
    }
    for (const content of [v1[4].contentAr, v1[4].contentEn]) {
      expect(content.mediaItems).toMatchObject([
        { mediaId: bindings.mediaIds["home-showcase-card-1"] },
        { mediaId: bindings.mediaIds["home-showcase-card-2"] },
        { mediaId: bindings.mediaIds["home-showcase-card-3"] }
      ]);
    }
    expect(v1[5].config.featureDetail.relatedFeaturePageIds).toContain(
      "id-task-checklists-recurring-tasks"
    );
    expect(v2[2].config.featureDetail.relatedFeaturePageIds).toContain(
      "id-project-task-management"
    );
    expect(v2[0].contentEn.title).toContain("repeat work");
    expect(v2[1].contentAr.html).toContain("الوردية");
    expect(v2[1].contentEn.html).toContain("handover");
    for (const content of [v2[1].contentAr, v2[1].contentEn]) {
      expect(content.html).toContain("<ul>");
      expect(content.figures[0].mediaId).toBe(bindings.mediaIds["home-showcase-card-3"]);
      expect(content.figures[0].html).toContain("<ol>");
    }
  });

  it("rejects incomplete bindings before writing sections", async () => {
    const { prisma, createMany } = catalogue();
    await expect(
      syncTemplateCatalog(prisma, new Map(), { ...bindings, pages: new Map() })
    ).rejects.toThrow("Missing related Feature Page");
    await expect(
      syncTemplateCatalog(prisma, new Map(), { ...bindings, mediaIds: {} })
    ).rejects.toThrow("Missing Feature Detail media");
    expect(createMany).not.toHaveBeenCalled();
  });

  it("leaves existing snapshots and deliberately emptied templates alone", async () => {
    const { prisma, createMany, templates } = catalogue();
    templates[0]!._count.sections = 7;
    templates[1]!.revision = 2;
    await syncTemplateCatalog(prisma, new Map(), bindings);
    expect(createMany).not.toHaveBeenCalled();
    expect(prisma.templateSection.create).not.toHaveBeenCalled();
  });
});
