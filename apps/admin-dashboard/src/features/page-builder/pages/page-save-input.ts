import { featureCardPayload, type FeatureDraft } from "../../../components/admin/feature-pages";
import type { BlogPostForm } from "../../../components/admin/blog-post-form";
import type { PageFormValue } from "../../../components/pages/page-form";
import type { CmsPage } from "../../../lib/types";
import type { CompositionDraftHandle } from "../composition-editor/types";
import { serializeRows, type WorkingCopy } from "../editorial-draft";
import { blogListingPayload } from "./private-preview";
import { pageMetadataPayload } from "./page-editor-adapter";

export function pageSaveInput({
  value,
  page,
  handle,
  copy,
  replacement,
  intent,
  feature,
  blog,
  saveMetadata
}: {
  value: PageFormValue;
  page: CmsPage;
  handle: CompositionDraftHandle | null;
  copy: WorkingCopy;
  replacement?: string;
  intent: "publish" | "draft";
  feature?: FeatureDraft;
  blog: BlogPostForm | null;
  saveMetadata: boolean;
}) {
  const { expectedVersion, ...metadata } = pageMetadataPayload(value, page.version ?? 1);
  const sections = serializeRows(handle, copy);
  const replaced =
    replacement && (sections?.length === 0 || sections?.some((s) => s.source?.id === replacement));
  return {
    ownerVersion: expectedVersion,
    draftId: copy.id,
    draftVersion: copy.version,
    intent,
    metadata: saveMetadata ? metadata : copy.payload?.metadata,
    feature: feature
      ? { ...featureCardPayload(feature), categoryId: feature.categoryId || null }
      : copy.payload?.feature,
    blog: blog ? blogListingPayload(blog) : copy.payload?.blog,
    sections,
    replaceWith: replaced ? replacement : undefined
  };
}
