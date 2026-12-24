import { readAdminApiIssues } from "../editor-safety/editor-issues";
import { mapCompositionFailure } from "./composition-editor/composition-issues";
import type { AdminTranslator } from "../../i18n/translator";
import type { PublicMedia } from "@taskedin/shared-types-validation";
import type { FeatureDraft } from "../../components/admin/feature-pages";
import type { AdminApiClient } from "../../lib/api-client";
import type { CmsPage, CmsPageSection } from "../../lib/types";
import type {
  CompositionDraftHandle,
  SectionEditorSubject,
  SectionEditorValue
} from "./composition-editor/types";
import { editorValueFor } from "./composition-editor/composition-drafts";
import type { TemplateDetail, TemplateSection } from "./types";
import type { pageMetadataPayload } from "./pages/page-editor-adapter";
import type { blogListingPayload } from "./pages/private-preview";
import type { TemplateMetadataValue } from "./templates/template-metadata-form";

type Row = {
  id: string;
  version: number;
  value?: SectionEditorValue & { blockDefinitionId: string; isRequired?: boolean };
  source?: SectionEditorSubject["stagedSource"];
};
export interface WorkingCopy {
  id?: string;
  version: number;
  media?: PublicMedia[];
  payload?: {
    ownerVersion: number;
    sections?: Row[];
    template?: TemplateMetadataValue;
    metadata?: Omit<ReturnType<typeof pageMetadataPayload>, "expectedVersion">;
    blog?: ReturnType<typeof blogListingPayload>;
    feature?: Partial<{ [K in keyof FeatureDraft]: FeatureDraft[K] | null }>;
    replaceWith?: string;
  };
}

export function serializeRows(handle: CompositionDraftHandle | null, saved: WorkingCopy) {
  if (!handle?.rows) return saved.payload?.sections;
  const persisted = new Map(saved.payload?.sections?.map((row) => [row.id, row]));
  const changes = new Map(handle.pending.map(({ section, value }) => [section.id, value]));
  return handle.rows.map((row) => {
    const { id, version, blockDefinitionId } = row;
    const previous = persisted.get(id);
    const changed =
      changes.get(id) ?? previous?.value ?? (version === 0 ? editorValueFor(row) : undefined);
    const source = row.stagedSource ?? previous?.source;
    return {
      id,
      version,
      ...(source && { source }),
      ...(changed && {
        value: {
          ...changed,
          blockDefinitionId,
          ...(row.ownerKind === "template" && { isRequired: row.isRequired })
        }
      })
    };
  });
}

async function loadRows(api: AdminApiClient, copy: WorkingCopy) {
  const ids = new Set(
    copy.payload?.sections?.flatMap((row) =>
      !row.version && row.value ? [row.value.blockDefinitionId] : []
    )
  );
  const blocks = await Promise.all([...ids].map((id) => api.pageBuilder.block(id)));
  return new Map(blocks.map((block) => [block.id, block]));
}

function workingRows<T extends CmsPageSection | TemplateSection>(
  rows: T[],
  draft: WorkingCopy,
  create: (row: Row, ordering: number) => T
) {
  return (
    draft.payload?.sections?.map((row, ordering) => {
      const original = rows.find((section) => section.id === row.id);
      if (!original) return create(row, ordering);
      return { ...original, ...row.value, ordering };
    }) ?? rows
  );
}

export async function restorePage(
  api: AdminApiClient,
  page: CmsPage,
  draft: WorkingCopy
): Promise<CmsPage> {
  const data = draft.payload;
  if (!data) return page;
  if (data.ownerVersion !== page.version)
    throw new Error("The saved draft was based on another page version.");
  const blocks = await loadRows(api, draft);
  const sections = workingRows<CmsPageSection>(
    page.sections ?? [],
    draft,
    ({ id, value, source }, ordering) => {
      const block = value && blocks.get(value.blockDefinitionId);
      if (!value || !block) throw new Error("Unavailable draft block.");
      const renderer = {
        ...block.renderer,
        nameAr: block.nameAr,
        nameEn: block.nameEn,
        status: block.status,
        category: block.category
      };
      return {
        ...value,
        id,
        ordering,
        version: 0,
        pageId: page.id,
        rendererDefinitionId: block.rendererDefinitionId,
        blockDefinition: { ...block, renderer },
        renderer,
        sourceTemplateSectionId: source?.sectionId,
        sourceTemplateId: source?.id
      };
    }
  );
  const meta = data.metadata;
  return {
    ...page,
    ...meta,
    ...(meta && {
      parentId: meta.parentId ?? null,
      seoJson: { ...meta.seo },
      ogJson: { ...meta.openGraph }
    }),
    sections
  };
}

export async function restoreTemplate(
  api: AdminApiClient,
  template: TemplateDetail,
  draft: WorkingCopy
) {
  if (!draft.payload) return template;
  if (template.version !== draft.payload.ownerVersion)
    throw new Error("The saved draft was based on another template version.");
  const blocks = await loadRows(api, draft);
  const sections = workingRows<TemplateSection>(
    template.sections,
    draft,
    ({ id, value }, ordering) => {
      const block = value && blocks.get(value.blockDefinitionId);
      if (!value || !block) throw new Error("Unavailable draft block.");
      return {
        ...value,
        id,
        ordering,
        version: 0,
        templateId: template.id,
        blockDefinition: block,
        isRequired: value.isRequired ?? false
      };
    }
  );
  return {
    ...template,
    ...draft.payload.template,
    sections,
    previewMedia: [...template.previewMedia, ...(draft.media ?? [])]
  };
}

export function sectionFailure(
  error: unknown,
  handle: CompositionDraftHandle | null,
  translator: AdminTranslator
) {
  const issue = readAdminApiIssues(error).find((i) => i.sectionId);
  const row = issue && handle?.rows?.find((r) => r.id === issue.sectionId);
  return row ? mapCompositionFailure(error, row, translator) : undefined;
}
