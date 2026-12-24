import { describe, expect, it, vi } from "vitest";

import { createAdminTranslator } from "../../../i18n/translator";
import { ApiClientError } from "../../../lib/api-client";
import type { CmsPage } from "../../../lib/types";
import {
  acknowledgeSectionDrafts,
  editorValueFor,
  pendingSectionDrafts,
  toggleVisibilityDraft,
  withSectionDraft
} from "../composition-editor/composition-drafts";
import type { CompositionState } from "../composition-editor/types";
import type { SectionContentInput } from "../types";
import { stageStructure } from "../composition-editor/structural-draft";
import { structurePair } from "../composition-editor/composition-history";
import { pageFormInitial, pageSections } from "./page-editor-adapter";
import { savePageDrafts } from "./page-save";
import { privatePreviewInput, privatePreviewHref } from "./private-preview";

const page = {
  id: "home",
  titleAr: "الرئيسية",
  titleEn: "Home",
  slugAr: "الرئيسية",
  slugEn: "home",
  purpose: "HOME",
  sourceTemplateId: "main",
  compositionMode: "TEMPLATE",
  version: 12,
  status: "PUBLISHED",
  indexable: true,
  ordering: 0,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  sections: ["first", "second", "third", "unchanged"].map((id, ordering) => ({
    id,
    pageId: "home",
    rendererDefinitionId: "hero",
    blockDefinitionId: "device",
    ordering,
    status: "ACTIVE" as const,
    version: ordering + 2,
    contentAr: { title: "صباح" },
    contentEn: { title: "Morning" },
    config: {}
  }))
} satisfies CmsPage;
const metadata = { ...pageFormInitial(page), titleEn: "Updated" };
const translator = createAdminTranslator("en");

function fixture() {
  const sections = pageSections(page);
  let state: CompositionState = { drafts: {}, selectedId: "unchanged", sections };
  for (const section of sections.slice(0, 3).reverse()) {
    state = withSectionDraft(state, section, {
      ...editorValueFor(section),
      contentAr: { title: "مساء" },
      contentEn: { title: "Evening" },
      config: { alignment: "center" }
    });
  }
  const updatePage = vi.fn(async () => ({ ...page, version: 13, titleEn: "Updated" }));
  const updatePageSection = vi.fn(
    async (id: string, sectionId: string, data: SectionContentInput) => {
      const section = page.sections.find((item) => item.id === sectionId)!;
      return {
        page: { ...page, id, version: data.expectedOwnerVersion + 1 },
        section: {
          ...section,
          contentAr: data.contentAr,
          contentEn: data.contentEn,
          config: data.config,
          version: data.expectedVersion + 1
        }
      };
    }
  );
  const api = { updatePage, pageBuilder: { updatePageSection, setPageSectionVisibility: vi.fn() } };
  return { api, state, drafts: pendingSectionDrafts(state), updatePageSection };
}

describe("one page save", () => {
  it("allows redo when the restored draft was saved with the same ID and rejects unrelated changes", () => {
    const { state } = fixture();
    const [, deletion] = structurePair(state, state.sections.slice(1), "first");
    deletion.drafts = state.drafts;
    const saved = state.sections.map((row) => ({ ...row, ...state.drafts[row.id] }));
    const apply = (sections: CompositionState["sections"]) =>
      stageStructure({ drafts: {}, sections, selectedId: "first" }, deletion, sections, new Map());
    expect(apply(saved)?.sections.map((row) => row.id)).toEqual(["second", "third", "unchanged"]);
    expect(
      apply(saved.map((row) => ({ ...row, contentEn: { title: "Someone else's changes" } })))
    ).toBeNull();
  });
  it("acknowledges a fully undone removal only at Save without mutating the original template mode", async () => {
    const { api, state } = fixture();
    const accept = vi.fn(),
      restorePageSections = vi.fn();
    const result = await savePageDrafts({
      page,
      translator,
      api: { ...api, pageBuilder: { ...api.pageBuilder, restorePageSections } },
      drafts: [],
      structure: { base: state.sections, sections: state.sections, accept }
    });
    expect(accept).toHaveBeenCalledOnce();
    expect(restorePageSections).not.toHaveBeenCalled();
    expect(result.page.compositionMode).toBe("TEMPLATE");
    expect(result.structureSaved).toBe(true);
  });
  it("keeps a staged deletion when its section was changed by another editor", async () => {
    const { api, state } = fixture();
    const accept = vi.fn(),
      restorePageSections = vi.fn();
    const base = state.sections.map((row) => ({ ...row, version: 1 }));
    const result = await savePageDrafts({
      page,
      translator,
      api: { ...api, pageBuilder: { ...api.pageBuilder, restorePageSections } },
      drafts: [],
      structure: { base, sections: state.sections.slice(1), accept }
    });
    expect(accept).not.toHaveBeenCalled();
    expect(restorePageSections).not.toHaveBeenCalled();
    expect(result.failure?.message).toBe(translator.t("pageBuilder.page.compositionConflict"));
  });
  it("stages and reverts visibility, and saves a visibility-only change without rewriting content", async () => {
    const { api, state, updatePageSection } = fixture();
    const original = { ...state, drafts: {} };
    const dirty = toggleVisibilityDraft(original, "first");
    expect(pendingSectionDrafts(toggleVisibilityDraft(dirty, "first"))).toEqual([]);
    const toggles = api.pageBuilder.setPageSectionVisibility;
    expect(toggles).not.toHaveBeenCalled();
    toggles.mockResolvedValue({
      page: { id: "home", compositionMode: "CUSTOM", version: 13 },
      section: { id: "first", status: "DRAFT", version: 3 }
    });
    const result = await savePageDrafts({
      api,
      page,
      drafts: pendingSectionDrafts(dirty),
      translator
    });
    expect(updatePageSection).not.toHaveBeenCalled();
    expect(toggles).toHaveBeenCalledWith("home", "first", {
      expectedSectionVersion: 2,
      expectedOwnerVersion: 12,
      visible: false
    });
    expect(result.page).toMatchObject({ compositionMode: "CUSTOM", version: 13 });
    expect(result.page.sections?.[0]).toMatchObject({
      status: "DRAFT",
      version: 3,
      contentEn: { title: "Morning" }
    });
    expect(acknowledgeSectionDrafts(dirty, result.saved).drafts).toEqual({});
  });

  it("uses the returned owner and section versions when visibility accompanies content", async () => {
    const { api, state } = fixture();
    const dirty = toggleVisibilityDraft(state, "first");
    api.pageBuilder.setPageSectionVisibility.mockResolvedValue({
      page: { id: "home", compositionMode: "CUSTOM", version: 14 },
      section: { id: "first", status: "DRAFT", version: 4 }
    });
    const result = await savePageDrafts({
      api,
      page,
      drafts: pendingSectionDrafts(dirty),
      translator
    });
    expect(api.pageBuilder.setPageSectionVisibility).toHaveBeenCalledWith("home", "first", {
      expectedSectionVersion: 3,
      expectedOwnerVersion: 13,
      visible: false
    });
    expect(result.page.sections?.[0]).toMatchObject({
      status: "DRAFT",
      contentEn: { title: "Evening" }
    });
    expect(result.page.version).toBe(16);
  });

  it("previews metadata, section drafts and visibility without saving or supplying renderer identities", () => {
    const { state } = fixture();
    const pending = pendingSectionDrafts(toggleVisibilityDraft(state, "unchanged"));
    const input = privatePreviewInput(
      metadata,
      12,
      { pending, language: "ar", acknowledge: vi.fn() },
      null
    );
    expect(input).toMatchObject({ titleEn: "Updated", language: "ar", expectedVersion: 12 });
    expect(input.drafts[0]).toMatchObject({
      id: "first",
      content: { contentEn: { title: "Evening" } }
    });
    expect(input.drafts[0]).not.toHaveProperty("rendererDefinitionId");
    expect(input.drafts.at(-1)).toEqual({ id: "unchanged", version: 5, visible: false });
    const url = new URL(privatePreviewHref("https://site.test", "x".repeat(43), "ar"));
    expect(url.pathname + url.search).toBe("/admin-preview/private?lang=ar");
    expect(url.hash).toBe("#" + "x".repeat(43));
    expect(() => privatePreviewHref("javascript:bad", "x".repeat(43), "ar")).toThrow();
  });
  it("saves metadata once, then both languages and styles in visual order using returned versions", async () => {
    const { api, state, drafts, updatePageSection } = fixture();
    const result = await savePageDrafts({ api, page, drafts, metadata, translator });
    expect(api.updatePage).toHaveBeenCalledWith(
      "home",
      expect.objectContaining({ expectedVersion: 12 })
    );
    expect(
      updatePageSection.mock.calls.map(([, id, data]) => [
        id,
        data.expectedOwnerVersion,
        data.expectedVersion
      ])
    ).toEqual([
      ["first", 13, 2],
      ["second", 14, 3],
      ["third", 15, 4]
    ]);
    expect(result.failure).toBeUndefined();
    expect(result.page).toMatchObject({
      titleEn: "Updated",
      version: 16,
      status: "PUBLISHED",
      compositionMode: "TEMPLATE"
    });
    expect(result.page.sections?.[0]).toMatchObject({
      contentAr: { title: "مساء" },
      contentEn: { title: "Evening" },
      config: { alignment: "center" },
      version: 3
    });
    expect(result.page.sections?.[3]).toBe(page.sections[3]);
    expect(acknowledgeSectionDrafts(state, result.saved).drafts).toEqual({});
  });

  it("stops on conflict, retaining unsent, conflicting and more recently changed values", async () => {
    const { api, state, drafts, updatePageSection } = fixture();
    const success = updatePageSection.getMockImplementation()!;
    updatePageSection
      .mockImplementationOnce(success)
      .mockRejectedValueOnce(new ApiClientError("conflict", 409, { code: "COMPOSITION_CONFLICT" }));
    const result = await savePageDrafts({ api, page, drafts, metadata, translator });
    expect(result.failure?.message).toContain("Page details saved. Saved 1 of 3");
    expect(result.failure?.message).toContain("Another session");
    expect(result.failure?.issues[0]?.sectionId).toBe("second");
    expect(updatePageSection).toHaveBeenCalledTimes(2);
    expect(result.metadataSaved).toBe(true);
    expect(result.page.version).toBe(14);
    expect(Object.keys(acknowledgeSectionDrafts(state, result.saved).drafts).sort()).toEqual([
      "second",
      "third"
    ]);
    const latest = { ...drafts[0]!.value, contentEn: { title: "Newer" } };
    const edited = withSectionDraft(state, drafts[0]!.section, latest);
    expect(acknowledgeSectionDrafts(edited, result.saved).drafts.first).toBe(latest);
  });

  it("can retry only the remaining drafts after a failed section without resubmitting metadata", async () => {
    const { api, state, drafts, updatePageSection } = fixture();
    updatePageSection
      .mockImplementationOnce(updatePageSection.getMockImplementation()!)
      .mockRejectedValueOnce(
        new ApiClientError("invalid", 400, {
          issues: [{ code: "INVALID", path: "contentAr.title" }]
        })
      );
    const partial = await savePageDrafts({ api, page, drafts, translator });
    expect(partial.failure?.issues[0]).toMatchObject({
      sectionId: "second",
      language: "ar",
      panel: "content"
    });
    const remaining = pendingSectionDrafts(acknowledgeSectionDrafts(state, partial.saved));
    const retry = await savePageDrafts({ api, page: partial.page, drafts: remaining, translator });
    expect(api.updatePage).not.toHaveBeenCalled();
    expect(
      updatePageSection.mock.calls.map(([, id, data]) => [id, data.expectedOwnerVersion])
    ).toEqual([
      ["first", 12],
      ["second", 13],
      ["second", 13],
      ["third", 14]
    ]);
    expect(retry.failure).toBeUndefined();
    expect(retry.page.version).toBe(15);
  });

  it("preflights button styles and backgrounds across all sections before mutation", async () => {
    const { api, drafts, updatePageSection } = fixture();
    drafts[1]!.value.config = { buttonStyles: { primary: "unknown" } };
    drafts[2]!.value.config = { sectionBackground: { unsupported: true } };
    const result = await savePageDrafts({
      api,
      page,
      drafts,
      metadata,
      translator: createAdminTranslator("ar")
    });
    expect(result.failure?.message).toContain("لم تُحفظ");
    expect(result.failure?.issues[0]).toMatchObject({
      sectionId: "second",
      fieldPath: "config.buttonStyles"
    });
    expect(result.failure?.issues[1]).toMatchObject({
      sectionId: "third",
      fieldPath: "config.sectionBackground"
    });
    expect(result.metadataSaved).toBe(false);
    expect(api.updatePage).not.toHaveBeenCalled();
    expect(updatePageSection).not.toHaveBeenCalled();
  });

  it("routes metadata errors to PageForm before any section writes", async () => {
    const { api, drafts, updatePageSection } = fixture();
    const conflict = new ApiClientError("stale", 409);
    api.updatePage.mockRejectedValueOnce(conflict);
    await expect(savePageDrafts({ api, page, drafts, metadata, translator })).rejects.toBe(
      conflict
    );
    expect(updatePageSection).not.toHaveBeenCalled();
  });
});
