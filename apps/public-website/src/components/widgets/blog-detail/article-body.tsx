import { prepareBlogDocument } from "@taskedin/cms-page-builder-engine";
import { blockBackgroundDefault } from "@taskedin/shared-types-validation/section-background";
import Link from "next/link";
import { Fragment } from "react";

import { asArray, asObject, stringFrom } from "../../../lib/i18n";
import { selectPublicMedia } from "../../../lib/public-media";
import type { JsonObject } from "../../../lib/types";
import { MotionBoundary } from "../../interaction/motion-boundary";
import { SectionTableOfContents } from "../../interaction/policy-toc.client";
import { ManagedText } from "../../ui/managed-text";
import { SectionShell } from "../../ui/section-shell";
import type { WidgetBlockProps } from "../widget-types";
import { articleContext, articleFacet } from "./article-model";
import { ArticleMedia } from "./article-media";
import { ArticleMotion } from "./article-motion.client";
import { CopyArticleLink } from "./copy-article-link.client";

function ArticleFigure({
  item,
  language,
  mediaById
}: Readonly<Pick<WidgetBlockProps, "language" | "mediaById"> & { item: JsonObject }>) {
  const caption = stringFrom(item.caption).trim();
  const media = selectPublicMedia(mediaById, {
    language,
    mediaId: stringFrom(item.mediaId),
    required: false,
    usage: "meaningful",
    fallbackAlt: caption
  });
  if (media?.status !== "ready") return null;
  const alt = stringFrom(item.alt).trim() || media.alt;
  return (
    <figure data-article-reveal="">
      <div data-article-media="">
        <ArticleMedia media={{ ...media, alt }} />
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

export function ArticleBody(props: Readonly<WidgetBlockProps>) {
  const { language, widget, editorPreview, mediaById } = props;
  const { config, content } = widget;
  const guide = widget.key === "feature_guide";
  const { post, index } = guide ? { post: undefined, index: "" } : articleContext(props);
  const ar = language === "ar";
  const parts = [content, ...asArray(content.figures).slice(0, 20).map(asObject)].map(
    (item, position) => ({
      item,
      ...prepareBlogDocument(item.html, `article-${position}-${widget.id}`)
    })
  );
  const headings =
    config.showToc === false ? [] : parts.flatMap((part) => part.headings).slice(0, 40);
  const title = stringFrom(content.heading) || stringFrom(content.title);
  const tags =
    config.showTags === false
      ? []
      : (post?.tags ?? []).flatMap(({ tag }) => {
          const link = articleFacet(tag, language, index, "tag");
          return link ? [link] : [];
        });
  const copy = config.showCopyLink !== false && (
    <CopyArticleLink
      preview={editorPreview || props.privatePreview}
      label={stringFrom(content.copyLabel).trim() || (ar ? "نسخ الرابط" : "Copy link")}
      success={stringFrom(content.copiedLabel).trim() || (ar ? "تم نسخ الرابط" : "Link copied")}
      error={
        ar
          ? "تعذّر النسخ. انسخ الرابط من شريط العنوان."
          : "Copy failed. Copy the link from the address bar."
      }
    />
  );
  const label =
    stringFrom(content.tocLabel).trim() ||
    (guide ? (ar ? "في هذا الدليل" : "In this guide") : ar ? "في هذا المقال" : "In this article");
  return (
    <SectionShell
      className={guide ? "article-reading feature-guide" : "article-reading"}
      surface={
        guide
          ? {
              decorations: blockBackgroundDefault("feature_detail.feature_guide.default")
                .decorations,
              ...widget.sectionBackground
            }
          : widget.sectionBackground
      }
    >
      <MotionBoundary id={widget.id} intensity={40} sectionMotion="reveal">
        <div className="article-reading__layout">
          {headings.length > 0 && (
            <aside className="article-reading__rail">
              <SectionTableOfContents
                className="article-toc"
                headings={headings}
                label={label}
                trackReadingPosition
              />
              {copy}
            </aside>
          )}
          <article className="article-reading__body">
            <ArticleMotion className="article-flow" disabled={editorPreview}>
              {title && (
                <h2 data-article-reveal="">
                  <ManagedText text={title} />
                </h2>
              )}
              {parts.map(({ html, item }, position) => (
                <Fragment key={position}>
                  {position > 0 && (
                    <ArticleFigure item={item} language={language} mediaById={mediaById} />
                  )}
                  {html && (
                    <div className="article-prose" dangerouslySetInnerHTML={{ __html: html }} />
                  )}
                </Fragment>
              ))}
              {tags.length > 0 && (
                <nav
                  className="article-tags"
                  aria-label={ar ? "وسوم المقال" : "Article tags"}
                  data-article-reveal=""
                >
                  {tags.map(({ href, label }) => (
                    <Link className="article-chip" key={href} href={href}>
                      {label}
                    </Link>
                  ))}
                </nav>
              )}
              {!headings.length && copy}
            </ArticleMotion>
          </article>
        </div>
      </MotionBoundary>
    </SectionShell>
  );
}
