import { describe, expect, it, vi } from "vitest";
import { createAdminTranslator } from "../../../i18n/translator";
import type { AdminApiClient } from "../../../lib/api-client";
import type { CmsPage } from "../../../lib/types";
import { createPageCompositionCallbacks } from "../pages/page-composition-callbacks";
import { createTemplateCompositionCallbacks } from "../templates/template-composition-callbacks";
import type { TemplateDetail } from "../types";
import { addSelection, hasMixedFeatureLayouts, selectedFeatureLayouts } from "./section-addition";
import type { SectionEditorSubject } from "./types";

const feature = "feature_detail.media_gallery.featureDetailMedia";
const blocks = [
  { id: "first", key: feature },
  { id: "other", key: "home.hero.homeHeroV2" },
  { id: "last", key: "feature_detail.how_it_works.featureDetailProcess" }
];
const section = (
  layout: string,
  status: SectionEditorSubject["status"] = "ACTIVE",
  blockKey = feature
) => ({
  blockKey,
  status,
  config: { presentation: { preset: "featureDetailMedia" }, featureDetailLayout: layout }
});

describe("feature layout selection for insertions", () => {
  it("requires an explicit choice only for selected Feature blocks on mixed, active Feature owners", () => {
    const mixed = [section("v1"), section("v2")];
    expect(hasMixedFeatureLayouts("FEATURE_DETAIL", mixed)).toBe(true);
    expect(hasMixedFeatureLayouts("STANDARD", mixed)).toBe(false);
    expect(
      hasMixedFeatureLayouts("FEATURE_DETAIL", [
        section("v2"),
        section("v3", "ARCHIVED"),
        section("v1", "ACTIVE", "home.hero"),
        section("other")
      ])
    ).toBe(false);
    const selected = new Set(["first", "other"]);
    expect(selectedFeatureLayouts(false, blocks, selected, "")).toBeUndefined();
    expect(selectedFeatureLayouts(true, blocks, new Set(["other"]), "v2")).toBeUndefined();
    expect(selectedFeatureLayouts(true, blocks, selected, "")).toBe("required");
    expect(selectedFeatureLayouts(true, blocks, selected, "v4")).toBe("required");
  });

  it.each(["page", "template"])(
    "sends a layout on single, before and bulk %s additions without leaking to other blocks",
    async (kind) => {
      const add = vi.fn(async (_id: string, input: { expectedOwnerVersion: number }) => ({
        page: { version: input.expectedOwnerVersion + 1 },
        ownerVersion: input.expectedOwnerVersion + 1,
        section: { id: "added" }
      }));
      const reorder = vi.fn();
      const api = {
        pageBuilder: {
          addPageSection: add,
          addTemplateSection: add,
          reorderPageSections: reorder,
          reorderTemplateSections: reorder
        }
      } as unknown as AdminApiClient;
      const owner = { id: "owner", version: 5, sections: [{ id: "existing" }] };
      const callbacks =
        kind === "page"
          ? createPageCompositionCallbacks({
              api,
              page: owner as unknown as CmsPage,
              pageId: owner.id,
              pageVersion: 5,
              translator: createAdminTranslator("en"),
              mutateComposition: async (action) => {
                await action();
              }
            })
          : createTemplateCompositionCallbacks({
              api,
              template: owner as unknown as TemplateDetail,
              mutate: async (action) => {
                await action();
              }
            });
      const ids = blocks.map((item) => item.id);
      const layouts = selectedFeatureLayouts(true, blocks, new Set(ids), "v3");
      if (!layouts || layouts === "required") throw new Error("Missing selection");
      await addSelection(callbacks, ["first"], undefined, layouts);
      await addSelection(callbacks, ["last"], "existing", layouts);
      await addSelection(callbacks, ids, undefined, layouts);
      expect(reorder).toHaveBeenCalledWith("owner", {
        expectedOwnerVersion: 6,
        sections: [
          { id: "added", ordering: 0 },
          { id: "existing", ordering: 1 }
        ]
      });
      expect(add.mock.calls.map(([, data]) => data)).toStrictEqual([
        { blockDefinitionId: "first", expectedOwnerVersion: 5, featureDetailLayout: "v3" },
        { blockDefinitionId: "last", expectedOwnerVersion: 5, featureDetailLayout: "v3" },
        { blockDefinitionId: "first", expectedOwnerVersion: 5, featureDetailLayout: "v3" },
        { blockDefinitionId: "other", expectedOwnerVersion: 6 },
        { blockDefinitionId: "last", expectedOwnerVersion: 7, featureDetailLayout: "v3" }
      ]);
    }
  );
});
