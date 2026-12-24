import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { blogQueryHref } from "../../lib/blog-query-href";
import { localizedString } from "../../lib/i18n";
import type { PublicBlogEnvelope, SupportedLanguage } from "../../lib/types";
import { contentText } from "./home-widget-helpers";
import type { PublicWidgetViewModel } from "./widget-types";

export { blogQueryHref };

export function blogPaginationItems(page: number, totalPages: number) {
  if (totalPages <= 1) return [];
  const pages = new Set([1, totalPages, page - 1, page, page + 1]);
  const visible = [...pages]
    .filter((value) => value >= 1 && value <= totalPages)
    .sort((a, b) => a - b);
  return visible.flatMap<number | "ellipsis">((value, index) => {
    const previous = visible[index - 1];
    return previous && value - previous > 1 ? ["ellipsis", value] : [value];
  });
}

export function BlogFilters({
  basePath,
  envelope,
  language,
  widget
}: Readonly<{
  basePath: string;
  envelope: PublicBlogEnvelope;
  language: SupportedLanguage;
  widget: PublicWidgetViewModel;
}>) {
  const query = envelope.query;
  const searchEnabled = widget.config.searchEnabled !== false;
  const tagFilterEnabled = widget.config.tagFilterEnabled !== false && envelope.tags.length > 0;
  const categoriesEnabled =
    widget.config.categoriesEnabled !== false && envelope.categories.length > 0;
  if (!categoriesEnabled && !tagFilterEnabled && !searchEnabled) return null;
  const allLabel = contentText(widget, "allLabel") || (language === "ar" ? "الكل" : "All");
  return (
    <div className="blogs-index-filters">
      {searchEnabled || tagFilterEnabled ? (
        <form action={basePath} className="blogs-index-search" method="get" role="search">
          {searchEnabled ? (
            <input
              aria-label={
                contentText(widget, "searchPlaceholder") ||
                (language === "ar" ? "ابحث في المدونة" : "Search the blog")
              }
              defaultValue={query.q}
              name="q"
              dir="auto"
              maxLength={120}
              placeholder={
                contentText(widget, "searchPlaceholder") ||
                (language === "ar" ? "ابحث في المدونة" : "Search the blog")
              }
              type="search"
            />
          ) : null}
          {categoriesEnabled && query.category ? (
            <input name="category" type="hidden" value={query.category} />
          ) : null}
          {tagFilterEnabled ? (
            <label className="blogs-index-tag-filter">
              <span>
                {contentText(widget, "tagFilterLabel") || (language === "ar" ? "الوسم" : "Tag")}
              </span>
              <select defaultValue={query.tag} name="tag">
                <option value="">{allLabel}</option>
                {envelope.tags.map((tag) => (
                  <option key={tag.id} value={language === "ar" ? tag.slugAr : tag.slugEn}>
                    {localizedString(language, { ar: tag.nameAr, en: tag.nameEn })}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <noscript>
            <button className="button" type="submit">
              {language === "ar" ? "بحث" : "Search"}
            </button>
          </noscript>
        </form>
      ) : null}
      {categoriesEnabled && (
        <nav
          aria-label={language === "ar" ? "تصنيفات المدونة" : "Blog categories"}
          className="blogs-index-categories"
        >
          <Link
            aria-current={!query.category ? "page" : undefined}
            href={blogQueryHref(basePath, { q: query.q, tag: query.tag })}
          >
            {allLabel}
          </Link>
          {envelope.categories.map((category) => {
            const slug = language === "ar" ? category.slugAr : category.slugEn;
            return (
              <Link
                aria-current={query.category === slug ? "page" : undefined}
                href={blogQueryHref(basePath, { category: slug, q: query.q, tag: query.tag })}
                key={category.id}
              >
                {localizedString(language, { ar: category.nameAr, en: category.nameEn })}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}

export function Pagination({
  basePath,
  envelope,
  language,
  widget
}: Readonly<{
  basePath: string;
  envelope: PublicBlogEnvelope;
  language: SupportedLanguage;
  widget: PublicWidgetViewModel;
}>) {
  const { page, totalPages } = envelope.pagination;
  const items = blogPaginationItems(page, totalPages);
  if (!items.length) return null;
  const href = (nextPage: number) => blogQueryHref(basePath, { ...envelope.query, page: nextPage });
  const previousLabel =
    contentText(widget, "previousLabel") || (language === "ar" ? "السابق" : "Previous");
  const nextLabel = contentText(widget, "nextLabel") || (language === "ar" ? "التالي" : "Next");
  const Prev = language === "ar" ? ArrowRight : ArrowLeft;
  const Next = language === "ar" ? ArrowLeft : ArrowRight;
  const previous = (
      <>
        <Prev size={17} aria-hidden />
        {previousLabel}
      </>
    ),
    next = (
      <>
        {nextLabel}
        <Next size={17} aria-hidden />
      </>
    );
  const pageLabel = contentText(widget, "pageLabel") || (language === "ar" ? "صفحة" : "Page");
  return (
    <nav
      aria-label={language === "ar" ? "صفحات المدونة" : "Blog pages"}
      className="blogs-index-pagination"
    >
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev">
          {previous}
        </Link>
      ) : (
        <span aria-disabled="true">{previous}</span>
      )}
      <div>
        {items.map((item, index) =>
          item === "ellipsis" ? (
            <span aria-hidden="true" key={`ellipsis-${index}`}>
              …
            </span>
          ) : (
            <Link
              aria-current={item === page ? "page" : undefined}
              aria-label={`${pageLabel} ${item}`}
              href={href(item)}
              key={item}
            >
              {item}
            </Link>
          )
        )}
      </div>
      {page < totalPages ? (
        <Link href={href(page + 1)} rel="next">
          {next}
        </Link>
      ) : (
        <span aria-disabled="true">{next}</span>
      )}
    </nav>
  );
}
