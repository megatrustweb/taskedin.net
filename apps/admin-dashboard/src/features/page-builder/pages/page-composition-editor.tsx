"use client";

import type { PublicMedia } from "@taskedin/shared-types-validation";
import { useMemo, type Ref } from "react";

import type { CmsPage } from "../../../lib/types";
import { ArticleSource } from "../section-editors/article/article-source";
import { CompositionEditor } from "../composition-editor/composition-editor";
import { pageCapabilities } from "../composition-editor/composition-state";
import type {
  CompositionEditorProps,
  CompositionDraftHandle,
  CompositionMutationCallbacks,
  PickerBlockSource
} from "../composition-editor/types";
import type { BlockSummary } from "../types";
import { blockToOption } from "../blocks/block-options";
import { pageSections, pageToCompositionOwner } from "./page-editor-adapter";
import { PageSaveButton } from "./page-editor-header";

export function PageCompositionEditor({
  blocks,
  callbacks,
  draftsRef,
  isWorking,
  canPublish,
  canSave,
  issues,
  issueRequest,
  blockSource,
  onDirtySectionsChange,
  page,
  previewBaseUrl,
  previewMedia
}: Readonly<{
  blocks: BlockSummary[];
  callbacks?: CompositionMutationCallbacks;
  draftsRef: Ref<CompositionDraftHandle>;
  isWorking: boolean;
  canPublish?: boolean;
  canSave: boolean;
  issues?: CompositionEditorProps["issues"];
  issueRequest?: CompositionEditorProps["issueRequest"];
  blockSource: PickerBlockSource;
  onDirtySectionsChange?: CompositionEditorProps["onDirtySectionsChange"];
  page: CmsPage;
  previewBaseUrl: string;
  previewMedia: PublicMedia[];
}>) {
  const sections = useMemo(() => pageSections(page), [page]);
  const blockOptions = useMemo(() => blocks.map(blockToOption), [blocks]);

  return (
    <div className="page-composition-workspace" aria-busy={isWorking} inert={isWorking}>
      <ArticleSource.Provider value={page.purpose === "BLOG_POST" ? page : null}>
        <CompositionEditor
          {...callbacks}
          blockOptions={blockOptions}
          capabilities={pageCapabilities}
          issues={issues}
          issueRequest={issueRequest}
          blockSource={blockSource}
          owner={pageToCompositionOwner(page)}
          pageSave={{
            draftsRef,
            footer: (
              <div className="visual-section-inspector__footer page-save-footer">
                <PageSaveButton canPublish={canPublish} isWorking={isWorking} canSave={canSave} />
              </div>
            )
          }}
          onDirtySectionsChange={onDirtySectionsChange}
          previewBaseUrl={previewBaseUrl}
          previewMedia={previewMedia}
          sections={sections}
        />
      </ArticleSource.Provider>
    </div>
  );
}
