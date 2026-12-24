import { mapPageEditorFailure } from "../../../components/pages/page-form-validation";
import type { PageFormValue } from "../../../components/pages/page-form";
import type { AdminTranslator } from "../../../i18n/translator";
import type { CmsPage } from "../../../lib/types";
import type { AdminEditorFailure } from "../../editor-safety/editor-issues";
import type { PageBuilderApi } from "../api";
import { mapCompositionFailure } from "../composition-editor/composition-issues";
import { hasSectionContentChanges } from "../composition-editor/composition-drafts";
import { savePageStructure } from "./page-structure-save";
import type { CompositionDraftHandle, SectionDraft } from "../composition-editor/types";
import { localizedBlockName } from "../page-builder-localization";
import type { PageCompositionResponse } from "../types";
import {
  isCompositionConflict,
  pageMetadataPayload,
  pageSectionSaveInput,
  pageSectionVersionInput
} from "./page-editor-adapter";
import { validatePageDrafts } from "./page-save-validation";

interface PageSaveRequest {
  api: {
    updatePage: (id: string, payload: unknown) => Promise<CmsPage>;
    pageBuilder: Pick<PageBuilderApi, "updatePageSection" | "setPageSectionVisibility"> &
      Partial<Pick<PageBuilderApi, "restorePageSections">>;
  };
  page: CmsPage;
  drafts: readonly SectionDraft[];
  structure?: CompositionDraftHandle["structure"];
  metadata?: PageFormValue;
  translator: AdminTranslator;
}

interface PageSaveResult {
  page: CmsPage;
  saved: readonly SectionDraft[];
  structureSaved?: boolean;
  metadataSaved: boolean;
  failure?: AdminEditorFailure;
}

// A write response has the normalized content, but not the preview's renderer
// and block metadata. Preserve those relations and all untouched sections.
function acceptSection(page: CmsPage, id: string, result: PageCompositionResponse): CmsPage {
  const saved = result.section;
  if (saved?.id !== id || result.page.id !== page.id || saved.pageId !== page.id) {
    throw new Error("Unexpected section response");
  }
  return {
    ...page,
    version: result.page.version,
    sections: page.sections?.map((section) =>
      section.id === id
        ? {
            ...section,
            version: saved.version,
            config: saved.config,
            contentAr: saved.contentAr,
            contentEn: saved.contentEn
          }
        : section
    )
  };
}

function acceptVisibility(page: CmsPage, id: string, result: PageCompositionResponse): CmsPage {
  const saved = result.section;
  if (saved?.id !== id || result.page.id !== page.id)
    throw new Error("Unexpected visibility response");
  return {
    ...page,
    compositionMode: result.page.compositionMode,
    version: result.page.version,
    sections: page.sections?.map((section) =>
      section.id === id ? { ...section, status: saved.status, version: saved.version } : section
    )
  };
}

export async function savePageDrafts({
  api,
  page,
  drafts,
  metadata,
  structure,
  translator
}: PageSaveRequest): Promise<PageSaveResult> {
  const { t, locale, number } = translator;
  const issues = validatePageDrafts(drafts, translator);
  if (issues.length) {
    return {
      page,
      saved: [],
      metadataSaved: false,
      failure: {
        title: t("pages.validation.saveTitle"),
        message: t("pageBuilder.page.save.review"),
        issues
      }
    };
  }
  let current = page;
  if (metadata) {
    // PageForm owns metadata errors and the slug/field navigation they require.
    const updated = await api.updatePage(page.id, pageMetadataPayload(metadata, page.version ?? 1));
    current = { ...page, ...updated, sections: page.sections, blogPost: page.blogPost };
  }
  const saved: SectionDraft[] = [];
  // Each existing endpoint commits independently. Never retry with an unseen
  // owner version or clear the failed draft and the rest of the queue.
  const restored = structure
    ? drafts.filter((d) => !structure.base.some((row) => row.id === d.section.id))
    : [];
  for (const draft of drafts) {
    if (restored.includes(draft)) continue;
    const { section, value } = draft;
    try {
      if (hasSectionContentChanges(draft)) {
        const result = await api.pageBuilder.updatePageSection(
          page.id,
          section.id,
          pageSectionSaveInput(current, section, value)
        );
        current = acceptSection(current, section.id, result);
      }
      if (value.status !== section.status) {
        const latest = current.sections?.find((entry) => entry.id === section.id);
        if (!latest) throw new Error("Missing section");
        const result = await api.pageBuilder.setPageSectionVisibility(page.id, section.id, {
          ...pageSectionVersionInput(current, latest),
          visible: value.status === "ACTIVE"
        });
        current = acceptVisibility(current, section.id, result);
      }
      saved.push(draft);
    } catch (error) {
      const failure = mapCompositionFailure(error, section, translator);
      const reason = isCompositionConflict(error)
        ? t("pageBuilder.page.compositionConflict")
        : failure.message;
      const message = t("pageBuilder.page.save.incomplete", {
        name: localizedBlockName(section, locale),
        saved: number(saved.length),
        total: number(drafts.length),
        reason
      });
      return {
        page: current,
        saved,
        metadataSaved: Boolean(metadata),
        failure: {
          title: failure.title,
          message: metadata ? t("pageBuilder.page.save.metadataSaved", { message }) : message,
          issues: failure.issues.length
            ? failure.issues
            : [
                {
                  code: "SECTION_SAVE_FAILED",
                  sectionId: section.id,
                  sectionKey: section.blockKey,
                  message: localizedBlockName(section, locale)
                }
              ]
        }
      };
    }
  }
  if (structure) {
    try {
      if (!api.pageBuilder.restorePageSections) throw new Error("Section history unavailable");
      current = await savePageStructure(current, structure, restored, {
        restorePageSections: api.pageBuilder.restorePageSections
      });
      return {
        page: current,
        saved: [...saved, ...restored],
        structureSaved: true,
        metadataSaved: Boolean(metadata)
      };
    } catch (error) {
      const failure = mapPageEditorFailure(error, "save", translator);
      return {
        page: current,
        saved,
        metadataSaved: Boolean(metadata),
        failure: isCompositionConflict(error)
          ? { ...failure, message: t("pageBuilder.page.compositionConflict") }
          : failure
      };
    }
  }
  return { page: current, saved, metadataSaved: Boolean(metadata) };
}
