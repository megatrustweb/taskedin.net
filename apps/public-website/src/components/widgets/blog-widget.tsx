import { blockButtonStyle } from "@taskedin/shared-types-validation/button-styles";
import { localizedString, pagePath } from "../../lib/i18n";
import { formatLocalizedNumber, localizeNumericText } from "../../lib/localized-number";
import type { PublicBlogPost, SupportedLanguage } from "../../lib/types";
import { CmsLink } from "../ui/cms-link";
import { LocalizedTextWithNumbers } from "../ui/localized-number";
import {
  contentText,
  hasHeading,
  hasRenderableWidgetMedia,
  hasSafeWidgetAction,
  HomeWidgetFrame,
  WidgetActions,
  WidgetHeading,
  WidgetMedia
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

const HOME_BLOG_CARD_LIMIT = 3;

function selectedBlogPostIds(config: WidgetBlockProps["widget"]["config"]) {
  if (!Array.isArray(config.selectedBlogPostIds)) return [];
  return [...new Set(config.selectedBlogPostIds)]
    .filter((value): value is string => typeof value === "string" && Boolean(value.trim()))
    .slice(0, HOME_BLOG_CARD_LIMIT);
}

export function selectHomeBlogPosts(
  posts: readonly PublicBlogPost[],
  selectedIds: readonly string[]
) {
  if (selectedIds.length === 0) return posts.slice(0, HOME_BLOG_CARD_LIMIT);
  const postsById = new Map(posts.map((post) => [post.id, post]));
  return selectedIds
    .flatMap((id) => {
      const post = postsById.get(id);
      return post ? [post] : [];
    })
    .slice(0, HOME_BLOG_CARD_LIMIT);
}

function publishedDate(value: string | null | undefined, language: SupportedLanguage) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return localizeNumericText(
    new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-US", {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
      year: "numeric"
    }).format(date),
    language
  );
}

function readingTime(post: PublicBlogPost, language: SupportedLanguage, template: string) {
  const minutes = language === "ar" ? post.readingTimeMinutesAr : post.readingTimeMinutesEn;
  if (!minutes) return "";
  const formattedMinutes = formatLocalizedNumber(minutes, language, { useGrouping: false });
  if (template.includes("{minutes}")) return template.replaceAll("{minutes}", formattedMinutes);
  return language === "ar" ? `${formattedMinutes} دقائق قراءة` : `${formattedMinutes} min read`;
}

export function BlogWidget({
  bootstrap,
  collections,
  language,
  mediaById,
  widget
}: Readonly<WidgetBlockProps>) {
  const renderablePosts = collections.blogPosts.flatMap((post) => {
    const title = localizedString(language, { ar: post.titleAr, en: post.titleEn });
    const excerpt = localizedString(language, { ar: post.excerptAr, en: post.excerptEn });
    const hasCoverMedia = hasRenderableWidgetMedia({
      fallbackAlt: title,
      language,
      mediaById,
      mediaId: post.coverMediaId ?? undefined
    });
    return title || excerpt || hasCoverMedia ? [{ excerpt, hasCoverMedia, post, title }] : [];
  });
  const selectedPosts = selectHomeBlogPosts(
    renderablePosts.map(({ post }) => post),
    selectedBlogPostIds(widget.config)
  );
  const renderableById = new Map(renderablePosts.map((item) => [item.post.id, item]));
  const posts = selectedPosts.flatMap((post) => {
    const item = renderableById.get(post.id);
    return item ? [item] : [];
  });
  const hasAction = hasSafeWidgetAction({ bootstrap, language, widget });
  const readingTimeTemplate = contentText(widget, "readingTimeLabel");
  const fallbackReadMoreLabel = contentText(widget, "readMoreLabel");
  const cardStyle = blockButtonStyle(widget.config, "cards");
  if (!hasHeading(widget) && posts.length === 0 && !hasAction) return null;

  return (
    <HomeWidgetFrame
      className="home-blog"
      headingId={`${widget.id}-heading`}
      widget={widget}
      width="full"
    >
      <WidgetHeading widget={widget} />
      {posts.length > 0 ? (
        <div className="home-blog__grid" role="list">
          {posts.map(({ excerpt, hasCoverMedia, post, title }) => {
            const routeable = Boolean(
              post.page && (post.page.slugAr.trim() || post.page.slugEn.trim())
            );
            const date = publishedDate(post.publishedAt, language);
            const duration = readingTime(post, language, readingTimeTemplate);
            const category = post.category
              ? localizedString(language, {
                  ar: post.category.nameAr,
                  en: post.category.nameEn
                })
              : "";
            const tags = (post.tags ?? [])
              .map(({ tag }) => localizedString(language, { ar: tag.nameAr, en: tag.nameEn }))
              .filter(Boolean)
              .slice(0, 3);
            const readMoreLabel =
              localizedString(language, { ar: post.ctaLabelAr, en: post.ctaLabelEn }) ||
              fallbackReadMoreLabel;
            const href =
              post.page && routeable
                ? pagePath(post.page, language, bootstrap.defaultLanguage)
                : "";

            return (
              <article className="home-blog__card" key={post.id} role="listitem">
                {hasCoverMedia ? (
                  <WidgetMedia
                    fallbackAlt={title}
                    language={language}
                    mediaById={mediaById}
                    mediaId={post.coverMediaId ?? undefined}
                    sizes="(max-width: 599px) 90vw, (max-width: 1199px) 44vw, 420px"
                    wrapperClassName="home-blog__media"
                  />
                ) : (
                  <span
                    aria-hidden="true"
                    className="home-blog__media home-blog__media--placeholder"
                  />
                )}
                {title || excerpt ? (
                  <div className="home-blog__body">
                    {category ? <p className="home-blog__category">{category}</p> : null}
                    {date || duration ? (
                      <p className="home-blog__meta">
                        <LocalizedTextWithNumbers
                          language={language}
                          text={[date, duration].filter(Boolean).join(" • ")}
                        />
                      </p>
                    ) : null}
                    {title ? (
                      <h3>
                        {href ? (
                          <CmsLink href={href} kind="internal" state="enabled" variant="text">
                            {title}
                          </CmsLink>
                        ) : (
                          title
                        )}
                      </h3>
                    ) : null}
                    {excerpt ? <p className="home-blog__excerpt">{excerpt}</p> : null}
                    {tags.length > 0 ? (
                      <ul className="home-blog__tags">
                        {tags.map((tag) => (
                          <li key={tag}>{tag}</li>
                        ))}
                      </ul>
                    ) : null}
                    {readMoreLabel && href ? (
                      <CmsLink
                        buttonStyle={cardStyle}
                        href={href}
                        kind="internal"
                        state="enabled"
                        variant="text"
                      >
                        {cardStyle ? (
                          readMoreLabel
                        ) : (
                          <>
                            <span>{readMoreLabel}</span>
                            <span aria-hidden="true" className="home-blog__link-arrow">
                              →
                            </span>
                          </>
                        )}
                      </CmsLink>
                    ) : null}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      ) : null}
      <WidgetActions bootstrap={bootstrap} language={language} widget={widget} />
    </HomeWidgetFrame>
  );
}
