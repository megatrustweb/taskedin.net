import type { FeatureDetailLayout } from "@taskedin/shared-types-validation";
import type { BlockDefinition, TemplateDetail } from "../types";
import type { CompositionOwner, SectionEditorSubject } from "./types";

export function newBlock(
  owner: CompositionOwner,
  kind: "page" | "template",
  block: BlockDefinition,
  rows: SectionEditorSubject[],
  layout?: FeatureDetailLayout
): SectionEditorSubject {
  const config = { ...block.defaultConfig };
  if (owner.purpose === "FEATURE_DETAIL" && block.key.startsWith("feature_detail.")) {
    const peer = rows.find(
      (r) =>
        r.status === "ACTIVE" &&
        r.blockKey.startsWith("feature_detail.") &&
        r.config.featureDetailLayout
    );
    config.featureDetailLayout =
      layout ?? peer?.config.featureDetailLayout ?? config.featureDetailLayout ?? "v1";
  }
  return {
    id: crypto.randomUUID(),
    version: 0,
    ownerKind: kind,
    ownerId: owner.id,
    pagePurpose: owner.purpose ?? undefined,
    ordering: rows.length,
    status: "ACTIVE",
    contentAr: block.defaultContentAr,
    contentEn: block.defaultContentEn,
    config,
    blockDefinitionId: block.id,
    blockKey: block.key,
    blockNameAr: block.nameAr,
    blockNameEn: block.nameEn,
    category: block.category,
    rendererDefinitionId: block.rendererDefinitionId,
    rendererKey: block.renderer.key,
    rendererSchema: block.renderer.schema
  };
}

export function duplicateRow(source: SectionEditorSubject): SectionEditorSubject {
  return {
    ...source,
    id: crypto.randomUUID(),
    version: 0,
    pageSource: undefined,
    sourceTemplateId: undefined,
    sourceTemplateSectionId: undefined,
    stagedSource: undefined
  };
}

export function copyTemplate(template: TemplateDetail, page: CompositionOwner) {
  return template.sections.map((section): SectionEditorSubject => {
    const block = section.blockDefinition;
    if (!block) throw new Error("Missing template block.");
    return {
      id: crypto.randomUUID(),
      version: 0,
      ownerKind: "page",
      ownerId: page.id,
      pagePurpose: page.purpose ?? undefined,
      ordering: section.ordering,
      status: section.status,
      stagedSource: { id: template.id, revision: template.revision, sectionId: section.id },
      blockDefinitionId: block.id,
      blockKey: block.key,
      blockNameAr: block.nameAr,
      blockNameEn: block.nameEn,
      category: block.category,
      rendererDefinitionId: block.rendererDefinitionId,
      rendererKey: block.renderer.key,
      rendererSchema: block.renderer.schema,
      contentAr: section.contentAr,
      contentEn: section.contentEn,
      config: section.config ?? {}
    };
  });
}
