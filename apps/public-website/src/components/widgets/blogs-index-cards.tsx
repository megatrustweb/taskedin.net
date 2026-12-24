import { blockButtonStyle } from "@taskedin/shared-types-validation/button-styles";
import Link from "next/link";
import { localizedString, pagePath } from "../../lib/i18n";
import { formatLocalizedNumber, localizeNumericText } from "../../lib/localized-number";
import type { PublicBlogPost, SupportedLanguage } from "../../lib/types";
import { CardCarousel } from "../interaction/collection-islands.client";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { LocalizedTextWithNumbers } from "../ui/localized-number";
import { ManagedText } from "../ui/managed-text";
import { withButtonStyle } from "../ui/cms-link";
import { contentText, WidgetMedia } from "./home-widget-helpers";
import type { PublicWidgetViewModel, WidgetBlockProps } from "./widget-types";

function localizedPost(post: PublicBlogPost, language: SupportedLanguage) {
  return {
    author: localizedString(language, { ar: post.authorNameAr, en: post.authorNameEn }),
    category: post.category
      ? localizedString(language, { ar: post.category.nameAr, en: post.category.nameEn })
      : "",
    excerpt: localizedString(language, { ar: post.excerptAr, en: post.excerptEn }),
    readingTime: language === "ar" ? post.readingTimeMinutesAr : post.readingTimeMinutesEn,
    title: localizedString(language, { ar: post.titleAr, en: post.titleEn })
  };
}

function postHref(post: PublicBlogPost, language: SupportedLanguage, defaultLanguage: "ar" | "en") {
  return post.page ? pagePath(post.page, language, defaultLanguage) : null;
}

function postActionLabel(
  post: PublicBlogPost,
  language: SupportedLanguage,
  widget: PublicWidgetViewModel
) {
  return (
    localizedString(language, { ar: post.ctaLabelAr, en: post.ctaLabelEn }) ||
    contentText(widget, "readMoreLabel")
  );
}

function PostMeta({
  language,
  post
}: Readonly<{ language: SupportedLanguage; post: PublicBlogPost }>) {
  const localized = localizedPost(post, language);
  const parts = [
    localized.author,
    post.publishedAt
      ? localizeNumericText(
          new Intl.DateTimeFormat(language === "ar" ? "ar-EG" : "en-US", {
            day: "numeric",
            month: "short",
            timeZone: "UTC",
            year: "numeric"
          }).format(new Date(post.publishedAt)),
          language
        )
      : "",
    localized.readingTime
      ? language === "ar"
        ? `${formatLocalizedNumber(localized.readingTime, language, { useGrouping: false })} دقائق قراءة`
        : `${formatLocalizedNumber(localized.readingTime, language, { useGrouping: false })} min read`
      : ""
  ].filter(Boolean);
  return parts.length ? (
    <p className="blogs-index-card__meta">
      <LocalizedTextWithNumbers language={language} text={parts.join(" · ")} />
    </p>
  ) : null;
}

function BlogCover({
  language,
  post,
  mediaById,
  featured = false
}: Readonly<
  Pick<WidgetBlockProps, "language" | "mediaById"> & { post: PublicBlogPost; featured?: boolean }
>) {
  const title = localizedPost(post, language).title;
  return (
    <div
      className={`blogs-index-card__media${featured ? " blogs-index-card__media--featured" : ""}`}
    >
      {post.coverMediaId ? (
        <WidgetMedia
          fallbackAlt={title}
          language={language}
          mediaById={mediaById}
          mediaId={post.coverMediaId}
          sizes={
            featured
              ? "(max-width: 839px) 100vw, 50vw"
              : "(max-width: 599px) 100vw, (max-width: 1199px) 50vw, 33vw"
          }
        />
      ) : (
        <span aria-hidden="true" className="blogs-index-media-placeholder" />
      )}
    </div>
  );
}

export function BlogCard(
  props: Readonly<WidgetBlockProps & { post: PublicBlogPost; featured?: boolean }>
) {
  const { bootstrap, language, post, featured } = props;
  const cardClass = featured ? "blogs-index-featured-card" : "blogs-index-card";
  const localized = localizedPost(post, language);
  const href = postHref(post, language, bootstrap.defaultLanguage);
  const actionLabel = postActionLabel(post, language, props.widget);
  const footer = (
    <>
      <PostMeta language={language} post={post} />
      {href && actionLabel ? (
        <Link
          className={withButtonStyle(
            "blogs-index-card__link",
            blockButtonStyle(props.widget.config, "cards")
          )}
          href={href}
        >
          {actionLabel} <span aria-hidden="true">→</span>
        </Link>
      ) : null}
    </>
  );
  const title = <ManagedText intensity={0} sectionMotion="none" text={localized.title} />;
  return (
    <article className={cardClass}>
      <BlogCover {...props} />
      <div className={cardClass + "__copy"}>
        {localized.category ? (
          <p className="blogs-index-card__category">{localized.category}</p>
        ) : null}
        <h3>
          {!featured && href && localized.title ? (
            <Link href={href} prefetch={false} className="blogs-index-card__title">
              {title}
            </Link>
          ) : (
            title
          )}
        </h3>
        {localized.excerpt ? (
          <FormattedManagedText
            className="blogs-index-card__excerpt"
            intensity={0}
            sectionMotion="none"
            text={localized.excerpt}
          />
        ) : null}
        {featured ? footer : <div className="blogs-index-card__footer">{footer}</div>}
      </div>
    </article>
  );
}

export function FeaturedArticles({
  posts,
  ...props
}: Readonly<WidgetBlockProps & { posts: PublicBlogPost[] }>) {
  const { language, widget } = props;
  if (!posts.length || widget.presentation.dispatch !== "blogs") return null;
  // Existing Blog sections use a reveal entrance. The nested rail has its own
  // slider policy, still subject to reduced motion, off and zero intensity.
  const railMotion = widget.presentation.value.motion === "none" ? "none" : "slider";
  return (
    <div className="blogs-index-featured">
      <p className="blogs-index-featured__label">
        {contentText(widget, "featuredLabel") || (language === "ar" ? "مميز" : "Featured")}
      </p>
      <CardCarousel
        autoplay={widget.config.autoplay !== false}
        pauseOnHover={widget.config.pauseOnHover === true}
        pauseOnHold={widget.config.pauseOnHold !== false}
        autoplayAtCompact
        autoplayIntervalMs={Number(widget.config.autoplayIntervalMs ?? 3500)}
        className="blogs-index-featured__rail"
        direction={language === "ar" ? "rtl" : "ltr"}
        draggable
        intensity={widget.presentation.value.intensity}
        labels={{
          carousel: language === "ar" ? "المقالات المميزة" : "Featured posts",
          next: language === "ar" ? "المقال التالي" : "Next post",
          previous: language === "ar" ? "المقال السابق" : "Previous post",
          slide: language === "ar" ? "مقال" : "Post",
          start: language === "ar" ? "تشغيل" : "Start",
          stop: language === "ar" ? "إيقاف" : "Stop"
        }}
        loop={widget.config.loop !== false}
        sectionMotion={railMotion}
        showArrows={false}
        showAutoplayControl={false}
        stopAutoplayOnInteraction={false}
        showPagination
        widgetId={`${widget.id}-featured`}
      >
        {posts.map((post) => (
          <BlogCard {...props} featured key={post.id} post={post} />
        ))}
      </CardCarousel>
    </div>
  );
}
