import type { AdminTranslator } from "../../../i18n/translator";
import type { useAuth } from "../../../lib/auth-context";
import type { CmsPage } from "../../../lib/types";
import type { CompositionMutationCallbacks } from "../composition-editor/types";
import type { PageCompositionResponse } from "../types";
import { pageSectionAddInput, pageSectionVersionInput } from "./page-editor-adapter";

export function createPageCompositionCallbacks({
  api,
  mutateComposition,
  page,
  pageId,
  pageVersion,
  translator
}: {
  api: ReturnType<typeof useAuth>["api"];
  mutateComposition: (action: () => Promise<PageCompositionResponse>) => Promise<void>;
  page: CmsPage;
  pageId: string;
  pageVersion: number;
  translator: AdminTranslator;
}): CompositionMutationCallbacks {
  return {
    onRestoreStructure: async (input) => {
      const request = api.pageBuilder.restorePageSections(pageId, input);
      await mutateComposition(() => request);
      return request;
    },
    onAdd: (blockDefinitionId, layout) =>
      mutateComposition(() =>
        api.pageBuilder.addPageSection(
          pageId,
          pageSectionAddInput(blockDefinitionId, pageVersion, layout)
        )
      ),
    onAddMany: (blockDefinitionIds, layouts) =>
      mutateComposition(async () => {
        let expectedOwnerVersion = pageVersion;
        let result: PageCompositionResponse | null = null;
        for (const blockDefinitionId of blockDefinitionIds) {
          result = await api.pageBuilder.addPageSection(
            pageId,
            pageSectionAddInput(
              blockDefinitionId,
              expectedOwnerVersion,
              layouts?.get(blockDefinitionId)
            )
          );
          expectedOwnerVersion = result.page.version;
        }
        if (!result) throw new Error(translator.t("pageBuilder.page.selectBlock"));
        return result;
      }),
    onAddBefore: (blockDefinitionId, beforeSectionId, layout) =>
      mutateComposition(async () => {
        const added = await api.pageBuilder.addPageSection(
          pageId,
          pageSectionAddInput(blockDefinitionId, pageVersion, layout)
        );
        const newId = added.section?.id;
        if (!newId) throw new Error(translator.t("pageBuilder.page.sectionMissing"));
        const ids = (page.sections ?? []).map((section) => section.id);
        const beforeIndex = Math.max(0, ids.indexOf(beforeSectionId));
        ids.splice(beforeIndex, 0, newId);
        return api.pageBuilder.reorderPageSections(pageId, {
          expectedOwnerVersion: added.page.version,
          sections: ids.map((id, ordering) => ({ id, ordering }))
        });
      }),
    onDelete: (section) =>
      mutateComposition(() =>
        api.pageBuilder.deletePageSection(
          pageId,
          section.id,
          pageSectionVersionInput(page, section)
        )
      ),
    onDuplicate: (section) =>
      mutateComposition(() =>
        api.pageBuilder.duplicatePageSection(
          pageId,
          section.id,
          pageSectionVersionInput(page, section)
        )
      ),
    onReorder: (sections: Array<{ id: string; ordering: number }>) =>
      mutateComposition(() =>
        api.pageBuilder.reorderPageSections(pageId, {
          sections,
          expectedOwnerVersion: pageVersion
        })
      )
  };
}
