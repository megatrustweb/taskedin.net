import { ApiClientError } from "../../../lib/api-client";
import type { CmsPage } from "../../../lib/types";
import type { PageBuilderApi } from "../api";
import type { CompositionDraftHandle, SectionDraft } from "../composition-editor/types";
import { editorValueFor } from "../composition-editor/composition-drafts";

type PendingStructure = NonNullable<CompositionDraftHandle["structure"]>;

// Deletion, restoration and the resulting order share the existing atomic,
// audited history operation. A fully undone draft only acknowledges the Save.
export async function savePageStructure(
  page: CmsPage,
  draft: PendingStructure,
  drafts: readonly SectionDraft[],
  api: Pick<PageBuilderApi, "restorePageSections">
) {
  const { base, sections } = draft;
  const current = page.sections ?? [];
  const existing = new Map(current.map((section) => [section.id, section]));
  const kept = new Set(sections.map((row) => row.id));
  const removed = base.filter((row) => !kept.has(row.id));
  if (
    base.length !== current.length ||
    base.some((row, i) => row.id !== current[i].id) ||
    removed.some((row) => existing.get(row.id)?.version !== row.version)
  ) {
    throw new ApiClientError("Page sections changed", 409, { code: "COMPOSITION_CONFLICT" });
  }
  if (base.length === sections.length && base.every((row, i) => row.id === sections[i].id)) {
    draft.accept();
    return page;
  }
  const values = new Map(drafts.map(({ section, value }) => [section.id, value]));
  const rows = sections.map((row) => {
    const live = existing.get(row.id);
    if (live) return live;
    if (!row.pageSource) throw new Error("Missing restored section metadata");
    return {
      ...row.pageSource,
      ...(values.get(row.id) ?? editorValueFor(row)),
      sourceTemplateId: null,
      sourceTemplateSectionId: null
    };
  });
  const result = await api.restorePageSections(page.id, {
    expectedOwnerVersion: page.version ?? 1,
    removed: removed.map((row) => ({ id: row.id, expectedSectionVersion: row.version })),
    sections: rows.map((row) =>
      existing.has(row.id)
        ? { id: row.id }
        : {
            blockDefinitionId: row.blockDefinitionId,
            config: row.config ?? {},
            contentAr: row.contentAr,
            contentEn: row.contentEn,
            status: row.status
          }
    )
  });
  if (result.page.id !== page.id || result.sections.length !== rows.length)
    throw new Error("Unexpected section history response");
  draft.accept(result);
  return {
    ...page,
    ...result.page,
    sections: rows.map((row, i) => ({ ...row, ...result.sections[i] }))
  };
}
