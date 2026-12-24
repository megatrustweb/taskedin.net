import { resolveLocalizedImages } from "@taskedin/shared-types-validation";
import { blogQueryHref } from "../../../lib/blog-query-href";
import { asObject, localizedInternalPath, pagePath, stringFrom } from "../../../lib/i18n";
import type { JsonObject, PublicBlogFacet, SupportedLanguage } from "../../../lib/types";
import type { WidgetBlockProps } from "../widget-types";

export function articleContext({
  bootstrap,
  collections,
  editorPreview,
  language,
  page
}: WidgetBlockProps) {
  const linked = collections.blogPosts.find((item) => (item.pageId ?? item.page?.id) === page.id);
  const post = editorPreview && page.blogPost !== undefined ? page.blogPost : linked;
  const parent = page.parent ?? post?.page?.parent;
  const index =
    parent?.purpose === "BLOG_INDEX"
      ? pagePath(parent, language, bootstrap.defaultLanguage)
      : localizedInternalPath("/blogs", language, bootstrap.defaultLanguage);
  const body = page.widgets?.find(
    (item) =>
      item.widgetDefinition?.key === "blog_post_content" &&
      (!item.status || item.status === "ACTIVE")
  );
  const legacy = resolveLocalizedImages<JsonObject>(asObject(body?.config), {}, language).config;
  return { post, index, legacy };
}

export function articleFacet(
  facet: PublicBlogFacet,
  language: SupportedLanguage,
  index: string,
  kind: "tag" | "category"
) {
  const slug = language === "ar" ? facet.slugAr : facet.slugEn;
  const label = language === "ar" ? facet.nameAr : facet.nameEn;
  return slug && label ? { label, href: blogQueryHref(index, { [kind]: slug }) } : null;
}

export function articleAuthor(value: unknown) {
  const author = typeof value === "string" ? value.trim() : "";
  return /^(?:Author TBD|المؤلف قيد التحديد)$/iu.test(author) ? "" : author;
}

export function articleTitle({ page, widget, language }: WidgetBlockProps) {
  return (
    stringFrom(widget.content.titleOverride).trim() ||
    (language === "ar" ? page.titleAr : page.titleEn)?.trim() ||
    stringFrom(widget.content.title)
  );
}
