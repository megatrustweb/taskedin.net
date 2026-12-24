import { CalendarDays, ChevronRight, Clock3, UserRound } from "lucide-react";
import Link from "next/link";

import { stringFrom } from "../../../lib/i18n";
import { formatLocalizedNumber, localizeNumericText } from "../../../lib/localized-number";
import { selectPublicMedia } from "../../../lib/public-media";
import type { SupportedLanguage } from "../../../lib/types";
import { MotionBoundary } from "../../interaction/motion-boundary";
import { FormattedManagedText } from "../../ui/formatted-managed-text";
import { ManagedText } from "../../ui/managed-text";
import { SectionShell } from "../../ui/section-shell";
import type { WidgetBlockProps } from "../widget-types";
import { isLeadingPublicWidget } from "../../ui/public-image-preload";
import { articleAuthor, articleContext, articleFacet, articleTitle } from "./article-model";
import { ArticleMedia } from "./article-media";
import { ArticleMotion } from "./article-islands.client";

function readingTime(minutes: number, language: SupportedLanguage) {
  const value = formatLocalizedNumber(minutes, language, { useGrouping: false });
  if (language === "en") return `${value} min read`;
  if (minutes === 1) return "دقيقة قراءة";
  if (minutes === 2) return "دقيقتان للقراءة";
  return `${value} ${minutes <= 10 ? "دقائق" : "دقيقة"} قراءة`;
}

export function ArticleHero(props: Readonly<WidgetBlockProps>) {
  const { language, mediaById, page, widget, editorPreview } = props;
  const { post, index, legacy } = articleContext(props);
  const ar = language === "ar";
  const title = articleTitle(props);
  const description =
    stringFrom(widget.content.descriptionOverride).trim() ||
    (ar ? post?.excerptAr : post?.excerptEn)?.trim() ||
    stringFrom(widget.content.description);
  const category = post?.category && articleFacet(post.category, language, index, "category");
  const coverIds = [
    stringFrom(widget.config.mediaId),
    post?.coverMediaId,
    stringFrom(legacy.coverMediaId)
  ];
  const cover = coverIds
    .map((mediaId) =>
      selectPublicMedia(mediaById, {
        mediaId,
        language,
        usage: "meaningful",
        required: false,
        fallbackAlt: title
      })
    )
    .find((media) => media?.status === "ready");
  const author =
    articleAuthor(ar ? post?.authorNameAr : post?.authorNameEn) || articleAuthor(legacy.author);
  const minutes = ar ? post?.readingTimeMinutesAr : post?.readingTimeMinutesEn;
  const date = new Date(
    post?.publishedAt || stringFrom(legacy.publishDate) || page.publishedAt || ""
  );
  const dateLabel = Number.isFinite(date.getTime())
    ? localizeNumericText(
        new Intl.DateTimeFormat(ar ? "ar-EG" : "en-US", {
          day: "numeric",
          month: "long",
          year: "numeric",
          timeZone: "UTC"
        }).format(date),
        language
      )
    : "";
  const id = `article-title-${widget.id}`;
  return (
    <SectionShell className="article-hero" labelledBy={id} surface={widget.sectionBackground}>
      <MotionBoundary id={widget.id} intensity={45} immediateEntrance sectionMotion="reveal">
        <ArticleMotion className="article-hero__grid" disabled={editorPreview}>
          <div className="article-hero__intro">
            {widget.config.showBreadcrumbs !== false && (
              <nav aria-label={ar ? "مسار التصفح" : "Breadcrumb"} data-article-reveal="">
                <Link href={index}>{ar ? "المدونة" : "Blogs"}</Link>
                {category && (
                  <>
                    <ChevronRight aria-hidden size={17} />
                    <Link className="article-chip" href={category.href}>
                      {category.label}
                    </Link>
                  </>
                )}
              </nav>
            )}
            <h1 id={id} data-article-reveal="">
              <ManagedText text={title} />
            </h1>
            {description && (
              <div data-article-reveal="">
                <FormattedManagedText className="article-hero__description" text={description} />
              </div>
            )}
            {Boolean(author || dateLabel || minutes) && (
              <div className="article-hero__meta" data-article-reveal="">
                {author && (
                  <span>
                    <UserRound aria-hidden size={19} />
                    {author}
                  </span>
                )}
                {dateLabel && (
                  <time dateTime={date.toISOString()}>
                    <CalendarDays aria-hidden size={19} />
                    {dateLabel}
                  </time>
                )}
                {minutes && minutes > 0 ? (
                  <span>
                    <Clock3 aria-hidden size={19} />
                    {readingTime(minutes, language)}
                  </span>
                ) : null}
              </div>
            )}
          </div>
          {cover && (
            <div className="article-hero__cover" data-article-media="" data-article-reveal="">
              <ArticleMedia media={cover} cover priority={isLeadingPublicWidget(props)} />
            </div>
          )}
        </ArticleMotion>
      </MotionBoundary>
    </SectionShell>
  );
}
