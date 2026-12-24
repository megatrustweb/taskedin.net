import type { useAuth } from "../../../lib/auth-context";
import { sectionAddInput } from "../composition-editor/section-addition";
import type {
  CompositionMutationCallbacks,
  SectionEditorSubject,
  SectionEditorValue
} from "../composition-editor/types";
import type { TemplateDetail } from "../types";

export function createTemplateCompositionCallbacks({
  api,
  mutate,
  template
}: {
  api: ReturnType<typeof useAuth>["api"];
  mutate: (action: () => Promise<unknown>, section?: SectionEditorSubject) => Promise<void>;
  template: TemplateDetail;
}): CompositionMutationCallbacks {
  return {
    onRestoreStructure: async (input) => {
      const request = api.pageBuilder.restoreTemplateSections(template.id, input);
      await mutate(() => request);
      return request;
    },
    onAdd: (blockDefinitionId, layout) =>
      mutate(() =>
        api.pageBuilder.addTemplateSection(
          template.id,
          sectionAddInput(blockDefinitionId, template.version, layout)
        )
      ),
    onAddMany: (blockDefinitionIds, layouts) =>
      mutate(async () => {
        let expectedOwnerVersion = template.version;
        for (const blockDefinitionId of blockDefinitionIds) {
          const response = await api.pageBuilder.addTemplateSection(
            template.id,
            sectionAddInput(
              blockDefinitionId,
              expectedOwnerVersion,
              layouts?.get(blockDefinitionId)
            )
          );
          expectedOwnerVersion = response.ownerVersion;
        }
      }),
    onAddBefore: (blockDefinitionId, beforeSectionId, layout) =>
      mutate(async () => {
        const added = await api.pageBuilder.addTemplateSection(
          template.id,
          sectionAddInput(blockDefinitionId, template.version, layout)
        );
        const ids = template.sections.map((section) => section.id);
        const beforeIndex = Math.max(0, ids.indexOf(beforeSectionId));
        ids.splice(beforeIndex, 0, added.section.id);
        await api.pageBuilder.reorderTemplateSections(template.id, {
          expectedOwnerVersion: added.ownerVersion,
          sections: ids.map((id, ordering) => ({ id, ordering }))
        });
      }),
    onDelete: (section) =>
      mutate(() =>
        api.pageBuilder.deleteTemplateSection(template.id, section.id, {
          expectedOwnerVersion: template.version,
          expectedSectionVersion: section.version
        })
      ),
    onDuplicate: (section) =>
      mutate(() =>
        api.pageBuilder.duplicateTemplateSection(template.id, section.id, {
          expectedOwnerVersion: template.version,
          expectedSectionVersion: section.version
        })
      ),
    onReorder: (sections) =>
      mutate(() =>
        api.pageBuilder.reorderTemplateSections(template.id, {
          sections,
          expectedOwnerVersion: template.version
        })
      ),
    onSave: (section, value: SectionEditorValue) =>
      mutate(
        () =>
          api.pageBuilder.updateTemplateSection(template.id, section.id, {
            contentAr: value.contentAr,
            contentEn: value.contentEn,
            config: value.config,
            expectedOwnerVersion: template.version,
            expectedVersion: section.version
          }),
        section
      ),
    onVisibilityChange: (section, visible) =>
      mutate(() =>
        api.pageBuilder.setTemplateSectionVisibility(template.id, section.id, {
          expectedOwnerVersion: template.version,
          expectedSectionVersion: section.version,
          visible
        })
      )
  };
}
