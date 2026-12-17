import type { BlogPostForm } from "../../../components/admin/blog-post-form";
import type { PageFormValue } from "../../../components/pages/page-form";
import { hasSectionContentChanges } from "../composition-editor/composition-drafts";
import type { CompositionDraftHandle } from "../composition-editor/types";
import { pageMetadataPayload } from "./page-editor-adapter";

export function blogSettingsPayload(form: BlogPostForm, expectedVersion: number) {
  return {
    expectedVersion,
    categoryId: form.categoryId || null,
    tagIds: form.tagIds,
    excerptAr: form.excerptAr || null,
    excerptEn: form.excerptEn || null,
    ctaLabelAr: form.ctaLabelAr.trim() || null,
    ctaLabelEn: form.ctaLabelEn.trim() || null,
    authorNameAr: form.authorNameAr.trim() || null,
    authorNameEn: form.authorNameEn.trim() || null,
    readingTimeMinutesAr: form.readingTimeMinutesAr ? Number(form.readingTimeMinutesAr) : null,
    readingTimeMinutesEn: form.readingTimeMinutesEn ? Number(form.readingTimeMinutesEn) : null,
    coverMediaId: form.coverMediaId || null,
    isFeatured: form.isFeatured,
    featuredOrder: Number(form.featuredOrder || 0)
  };
}

export function privatePreviewInput(
  metadata: PageFormValue,
  expectedVersion: number,
  handle: CompositionDraftHandle,
  blog: BlogPostForm | null
) {
  return {
    ...pageMetadataPayload(
      { ...metadata, parentId: metadata.parentId || undefined },
      expectedVersion
    ),
    language: handle.language,
    ...(blog ? { blog: blogSettingsPayload(blog, expectedVersion) } : {}),
    drafts: handle.pending.map((draft) => {
      const { section, value } = draft;
      return {
        id: section.id,
        version: section.version,
        visible: value.status === "ACTIVE",
        ...(hasSectionContentChanges(draft)
          ? {
              content: {
                contentAr: value.contentAr,
                contentEn: value.contentEn,
                config: value.config
              }
            }
          : {})
      };
    })
  };
}

// Only the server-configured preview origin receives a capability. The editable
// canonical site URL and any server-returned redirect are deliberately unused.
export function privatePreviewHref(origin: string, token: string, language: "ar" | "en") {
  const url = new URL(origin);
  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password ||
    !/^[a-zA-Z0-9_-]{43}$/u.test(token)
  )
    throw new Error("Invalid preview link");
  const href = new URL("/admin-preview/private", url.origin);
  href.searchParams.set("lang", language);
  href.hash = token;
  return href.toString();
}
