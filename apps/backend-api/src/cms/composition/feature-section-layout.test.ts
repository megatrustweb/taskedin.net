import type { Prisma } from "@taskedin/database/client";
import { describe, expect, it, vi } from "vitest";
import { CompositionSnapshotService } from "./composition-snapshot.service.js";
import { configForBlockAddition } from "./feature-section-layout.js";
import { addPageSection } from "./page-section-mutations.js";
import { addTemplateSection } from "./template-section-mutations.js";

const config = {
  presentation: { preset: "featureDetailHero", widgetKey: "feature_detail_hero" },
  featureDetail: { mediaId: "hero" },
  featureDetailLayout: "v1"
};
const block = {
  id: "feature",
  widgetDefinitionId: "hero",
  status: "ACTIVE",
  defaultContentAr: { title: "عنوان الميزة" },
  defaultContentEn: { title: "Feature title" },
  defaultConfig: config
};
const dto = { blockDefinitionId: block.id, expectedOwnerVersion: 2 };

function target(layouts: string[], purpose = "FEATURE_DETAIL", isSystem = true) {
  const sourceTemplate = { key: "feature_detail_template_v3", isSystem };
  const sections = layouts.map((layout) => ({
    config: { ...config, featureDetailLayout: layout }
  }));
  const create = vi.fn();
  const mutations = { create, count: vi.fn().mockResolvedValue(sections.length) };
  const transaction = {
    page: { findUnique: vi.fn().mockResolvedValue({ purpose, sourceTemplate, widgets: sections }) },
    template: { findUnique: vi.fn().mockResolvedValue({ ...sourceTemplate, purpose, sections }) },
    blockDefinition: { findUnique: vi.fn().mockResolvedValue(block) },
    pageWidget: mutations,
    templateSection: mutations
  } as unknown as Prisma.TransactionClient;
  return { transaction, create, sections };
}

describe("manual Feature block additions", () => {
  it("uses the explicit choice only for ambiguous Feature owners", async () => {
    for (const add of [addPageSection, addTemplateSection]) {
      for (const [layouts, purpose, expected] of [
        [["v1", "v3"], "FEATURE_DETAIL", "v2"],
        [["v3"], "FEATURE_DETAIL", "v3"],
        [["v1", "v3"], "STANDARD", "v1"]
      ] as const) {
        const { transaction, create } = target([...layouts], purpose);
        await add(
          transaction,
          "owner",
          { ...dto, featureDetailLayout: "v2" },
          "staff",
          new CompositionSnapshotService()
        );
        expect(create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            config: { ...config, featureDetailLayout: expected }
          })
        });
      }
    }
  });

  it.each([
    [["v2", "v2"], "v2"],
    [[], "v1"],
    [["v1", "v2"], "v1"],
    [["unknown", "v2"], "v2"]
  ] as const)(
    "adapts new sections for %j without editing any existing snapshot",
    async (layouts, expected) => {
      for (const add of [addPageSection, addTemplateSection]) {
        const { transaction, create, sections } = target([...layouts]);
        const before = structuredClone(sections);
        await add(transaction, "owner", dto, "staff", new CompositionSnapshotService());
        expect(create).toHaveBeenCalledWith({
          data: expect.objectContaining({
            config: { ...config, featureDetailLayout: expected },
            contentAr: block.defaultContentAr,
            contentEn: block.defaultContentEn
          })
        });
        expect(config.featureDetailLayout).toBe("v1");
        expect(sections).toEqual(before);
      }
    }
  );

  it("keeps the default on generic owners and ambiguous custom templates", async () => {
    const page = target(["v2"], "STANDARD");
    const template = target(["v2", "v3"], "FEATURE_DETAIL", false);
    await expect(configForBlockAddition(page.transaction, { pageId: "id" }, config)).resolves.toBe(
      config
    );
    await expect(
      configForBlockAddition(template.transaction, { templateId: "id" }, config)
    ).resolves.toBe(config);
  });

  it("never requests a layout for unrelated additions", async () => {
    const { transaction } = target([]);
    const unrelated = { presentation: { preset: "homeHeroV2" } };
    await expect(configForBlockAddition(transaction, { pageId: "id" }, unrelated)).resolves.toBe(
      unrelated
    );
    expect(transaction.page.findUnique).not.toHaveBeenCalled();
  });
});
