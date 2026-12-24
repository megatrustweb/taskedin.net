"use client";

import { CompositionEditor } from "../composition-editor/composition-editor";
import { blockToOption } from "../blocks/block-options";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { templateCapabilities } from "../composition-editor/composition-state";
import type {
  CompositionMutationCallbacks,
  CompositionEditorProps,
  CompositionOwner,
  PickerBlockSource,
  SectionEditorSubject
} from "../composition-editor/types";
import type { BlockSummary, TemplateDetail, TemplateSection } from "../types";

export function TemplateCompositionEditor({
  draftsRef,
  callbacks,
  issues,
  issueRequest,
  blockSource,
  previewBaseUrl,
  onDirtySectionsChange,
  template,
  blocks
}: Readonly<{
  draftsRef?: NonNullable<CompositionEditorProps["pageSave"]>["draftsRef"];
  callbacks?: CompositionMutationCallbacks;
  issues?: CompositionEditorProps["issues"];
  issueRequest?: CompositionEditorProps["issueRequest"];
  blockSource: PickerBlockSource;
  previewBaseUrl: string;
  onDirtySectionsChange?: CompositionEditorProps["onDirtySectionsChange"];
  template: TemplateDetail;
  blocks: BlockSummary[];
}>) {
  const { t } = useOptionalAdminI18n();
  return (
    <CompositionEditor
      {...callbacks}
      pageSave={
        draftsRef
          ? {
              draftsRef,
              kind: "template",
              footer: (
                <div className="visual-section-inspector__footer page-save-footer">
                  <button
                    type="submit"
                    form="template-details"
                    value="draft"
                    className="button secondary"
                  >
                    {t("pageBuilder.actions.draft")}
                  </button>
                  <button type="submit" form="template-details" value="publish" className="button">
                    {t("pageBuilder.actions.publishChanges")}
                  </button>
                </div>
              )
            }
          : undefined
      }
      blockOptions={blocks.map(blockToOption)}
      capabilities={templateCapabilities}
      emptyMessage={t("pageBuilder.templates.composition.empty")}
      issues={issues}
      issueRequest={issueRequest}
      blockSource={blockSource}
      owner={templateOwner(template)}
      onDirtySectionsChange={onDirtySectionsChange}
      previewBaseUrl={previewBaseUrl}
      previewMedia={template.previewMedia}
      sections={template.sections.map((section) =>
        templateSectionToEditor(section, template.purpose)
      )}
      title={t("pageBuilder.templates.composition.title")}
    />
  );
}

export function templateSectionToEditor(
  section: TemplateSection,
  pagePurpose?: TemplateDetail["purpose"]
): SectionEditorSubject {
  const block = section.blockDefinition;
  return {
    id: section.id,
    ownerId: section.templateId,
    ownerKind: "template",
    pagePurpose,
    blockDefinitionId: section.blockDefinitionId,
    blockKey: block?.key ?? section.blockDefinitionId,
    blockNameAr: block?.nameAr ?? "قسم",
    blockNameEn: block?.nameEn ?? "Section",
    category: block?.category ?? "content",
    rendererDefinitionId: block?.rendererDefinitionId ?? "",
    rendererKey: block?.renderer.key ?? "unknown",
    rendererSchema: block?.renderer.schema ?? {},
    contentAr: section.contentAr,
    contentEn: section.contentEn,
    config: section.config ?? {},
    ordering: section.ordering,
    status: section.status,
    version: section.version,
    isRequired: section.isRequired
  };
}

export function templateOwner(template: TemplateDetail): CompositionOwner {
  return {
    id: template.id,
    titleAr: template.nameAr,
    titleEn: template.nameEn,
    purpose: template.purpose,
    status: template.status,
    templateNameAr: template.nameAr,
    templateNameEn: template.nameEn,
    version: template.version
  };
}
