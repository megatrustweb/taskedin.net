import type { PageFormValue } from "../../../components/pages/page-form";
import type { CmsPage, CmsPageSection, JsonObject } from "../../../lib/types";
import type {
  CompositionOwner,
  SectionEditorSubject,
  SectionEditorValue
} from "../composition-editor/types";
import type { PageCompositionResponse, SectionContentInput, SectionVersionInput } from "../types";

export { sectionAddInput as pageSectionAddInput } from "../composition-editor/section-addition";

export function pageSectionVersionInput(
  page: Pick<CmsPage, "version">,
  section: Pick<CmsPageSection, "version">
): SectionVersionInput {
  return {
    expectedOwnerVersion: page.version ?? 1,
    expectedSectionVersion: section.version ?? 1
  };
}

export function pageSectionSaveInput(
  page: Pick<CmsPage, "version">,
  section: Pick<CmsPageSection, "version">,
  value: SectionEditorValue
): SectionContentInput {
  return {
    contentAr: value.contentAr,
    contentEn: value.contentEn,
    config: value.config,
    expectedOwnerVersion: page.version ?? 1,
    expectedVersion: section.version ?? 1
  };
}

export function pageMetadataPayload(value: PageFormValue, expectedVersion: number) {
  return {
    titleAr: value.titleAr,
    titleEn: value.titleEn,
    slugAr: value.slugAr,
    slugEn: value.slugEn,
    parentId: value.parentId,
    seo: pageImagePayload(value.seo),
    openGraph: pageImagePayload(value.openGraph),
    canonicalUrlAr: value.canonicalUrlAr,
    canonicalUrlEn: value.canonicalUrlEn,
    indexable: value.indexable,
    expectedVersion
  };
}

export function pageCreatePayload(value: PageFormValue) {
  const { status: _status, ...payload } = value;
  void _status;
  return {
    ...payload,
    seo: pageImagePayload(value.seo),
    openGraph: pageImagePayload(value.openGraph)
  };
}

function pageImagePayload<T extends { imageMediaId?: string }>(value: T) {
  const { imageMediaId, ...metadata } = value;
  return imageMediaId === "" ? metadata : { ...metadata, imageMediaId };
}

export function mergeCompositionOwner(page: CmsPage, response: PageCompositionResponse): CmsPage {
  return { ...page, ...response.page };
}

export function isCompositionConflict(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as { status?: unknown; body?: unknown };
  if (candidate.status !== 409 || typeof candidate.body !== "object" || !candidate.body) {
    return false;
  }
  return (candidate.body as { code?: unknown }).code === "COMPOSITION_CONFLICT";
}

export function pageSections(page: CmsPage | null): SectionEditorSubject[] {
  if (!page) return [];
  return (page.sections ?? []).map((section) => ({
    ...pageSectionToEditor(section),
    pagePurpose: page.purpose
  }));
}

export function pageSectionToEditor(section: CmsPageSection): SectionEditorSubject {
  const block = section.blockDefinition;
  return {
    pageSource: section,
    id: section.id,
    ownerId: section.pageId,
    ownerKind: "page",
    blockDefinitionId: section.blockDefinitionId ?? block?.id ?? "",
    blockKey: block?.key ?? section.renderer?.key ?? section.id,
    blockNameAr: block?.nameAr ?? section.renderer?.nameAr ?? "قسم",
    blockNameEn: block?.nameEn ?? section.renderer?.nameEn ?? "Section",
    category: block?.category ?? section.renderer?.category ?? "content",
    rendererDefinitionId: section.rendererDefinitionId,
    rendererKey: section.renderer?.key ?? block?.renderer.key ?? "unknown",
    rendererSchema: section.renderer?.schema ?? block?.renderer.schema ?? {},
    contentAr: section.contentAr,
    contentEn: section.contentEn,
    config: section.config ?? {},
    ordering: section.ordering,
    status: section.status,
    version: section.version ?? 1,
    sourceTemplateId: section.sourceTemplateId,
    sourceTemplateSectionId: section.sourceTemplateSectionId
  };
}

export function pageToCompositionOwner(page: CmsPage): CompositionOwner {
  return {
    ...page,
    compositionMode: page.compositionMode,
    purpose: page.purpose,
    templateNameAr: page.sourceTemplate?.nameAr,
    templateNameEn: page.sourceTemplate?.nameEn,
    version: page.version ?? 1
  };
}

export function pageFormInitial(page: CmsPage): PageFormValue {
  const seo = objectValue(page.seoJson);
  const openGraph = objectValue(page.ogJson);
  return {
    titleAr: page.titleAr,
    titleEn: page.titleEn,
    slugAr: page.slugAr,
    slugEn: page.slugEn,
    templateId: page.sourceTemplateId,
    parentId: page.parentId ?? undefined,
    status: page.status,
    seo: {
      ...(text(seo, "imageMediaId") ? { imageMediaId: text(seo, "imageMediaId") } : {}),
      metaTitleAr: text(seo, "metaTitleAr"),
      metaTitleEn: text(seo, "metaTitleEn"),
      metaDescriptionAr: text(seo, "metaDescriptionAr"),
      metaDescriptionEn: text(seo, "metaDescriptionEn"),
      focusKeyphraseAr: text(seo, "focusKeyphraseAr"),
      focusKeyphraseEn: text(seo, "focusKeyphraseEn")
    },
    openGraph: {
      titleAr: text(openGraph, "titleAr"),
      titleEn: text(openGraph, "titleEn"),
      descriptionAr: text(openGraph, "descriptionAr"),
      descriptionEn: text(openGraph, "descriptionEn"),
      imageMediaId: text(openGraph, "imageMediaId")
    },
    canonicalUrlAr: page.canonicalUrlAr ?? "",
    canonicalUrlEn: page.canonicalUrlEn ?? "",
    indexable: page.indexable
  };
}

function objectValue(value: unknown): JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function text(value: JsonObject, key: string) {
  return typeof value[key] === "string" ? String(value[key]) : "";
}
