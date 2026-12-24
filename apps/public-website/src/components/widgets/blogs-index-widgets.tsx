import type { ReactNode } from "react";

import { pagePath } from "../../lib/i18n";
import { otherArticles } from "../../lib/related-articles";
import {
  articlePageSize,
  blogListingConfig,
  featuredPostLimit
} from "../../lib/blog-listing-config";
import type { PublicBlogEnvelope, PublicBlogPost } from "../../lib/types";
import { BlogDiscovery } from "../interaction/blog-discovery.client";
import { MotionBoundary } from "../interaction/motion-boundary";
import { ActionBanner } from "./action-banner";
import { SectionHeading } from "../ui/section-heading";
import { DiscoveryEmpty } from "../ui/discovery-empty";
import { SectionShell } from "../ui/section-shell";
import { BlogCard, FeaturedArticles } from "./blogs-index-cards";
import { BlogFilters, Pagination } from "./blogs-index-discovery";
import { contentText, configText, WidgetActions, WidgetMedia } from "./home-widget-helpers";
import type {
  BlogsCapablePublicWidgetPresentation,
  PublicWidgetViewModel,
  WidgetBlockProps
} from "./widget-types";

export { blogPaginationItems, blogQueryHref } from "./blogs-index-discovery";

function blogsPresentation(widget: PublicWidgetViewModel): BlogsCapablePublicWidgetPresentation {
  if (widget.presentation.dispatch !== "blogs") {
    throw new Error(`Blogs renderer received non-Blogs widget ${widget.key}`);
  }
  return widget.presentation.value;
}

function BlogsWidgetFrame({
  children,
  className,
  headingId,
  widget
}: Readonly<{
  children: ReactNode;
  className: string;
  headingId?: string;
  widget: PublicWidgetViewModel;
}>) {
  const presentation = blogsPresentation(widget);
  const content = (
    <div
      className={`blogs-index-widget ${className}`}
      data-widget-key={presentation.widgetKey}
      data-widget-preset={presentation.preset}
    >
      {children}
    </div>
  );
  return (
    <SectionShell
      surface={widget.sectionBackground}
      alignment={presentation.alignment}
      background={presentation.background}
      className={`blogs-index-section blogs-index-section--${presentation.widgetKey}--${presentation.preset}`}
      contained={false}
      density={presentation.density}
      headingScale={presentation.headingScale}
      labelledBy={headingId}
      mediaPosition={presentation.mediaPosition}
      presentation={presentation.layout}
      windowBehavior={presentation.windowBehavior}
      width="content"
    >
      <div className="section-shell__container">
        {presentation.motion === "none" ? (
          content
        ) : (
          <MotionBoundary
            id={widget.id}
            immediateEntrance={presentation.preset === "blogsIndexHero"}
            intensity={presentation.intensity}
            sectionMotion={presentation.motion}
          >
            {content}
          </MotionBoundary>
        )}
      </div>
    </SectionShell>
  );
}

function BlogsHero(props: Readonly<WidgetBlockProps>) {
  const { language, mediaById, widget } = props;
  const title = contentText(widget, "title");
  if (!title) return null;
  const presentation = blogsPresentation(widget);
  const mediaId = configText(widget.config, "backgroundMediaId", "mediaId");
  return (
    <BlogsWidgetFrame
      className="blogs-index-hero"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <div className="blogs-index-hero__copy">
        <SectionHeading
          description={contentText(widget, "description")}
          eyebrow={contentText(widget, "eyebrow")}
          id={`${widget.id}-heading`}
          intensity={presentation.intensity}
          level={1}
          sectionMotion={presentation.motion}
          title={title}
        />
        <WidgetActions {...props} showUnavailable />
      </div>
      <div aria-hidden={!mediaId || undefined} className="blogs-index-hero__visual">
        {mediaId ? (
          <WidgetMedia
            fallbackAlt={title}
            language={language}
            mediaById={mediaById}
            mediaId={mediaId}
            priority
            sizes="(max-width: 839px) 100vw, 50vw"
          />
        ) : (
          <span className="blogs-index-media-placeholder" />
        )}
      </div>
    </BlogsWidgetFrame>
  );
}

function fallbackBlogEnvelope(posts: PublicBlogPost[]): PublicBlogEnvelope {
  return {
    categories: [],
    featuredItems: [],
    items: posts,
    media: [],
    pagination: { page: 1, pageSize: posts.length || 6, totalItems: posts.length, totalPages: 1 },
    query: { category: "", q: "", tag: "" },
    tags: []
  };
}

function featuredPosts({ collections, widget }: Readonly<WidgetBlockProps>) {
  const posts =
    collections.blogListing?.featuredItems ??
    collections.blogPosts.filter((post) => post.isFeatured);
  return posts.slice(0, featuredPostLimit(widget.config.featuredLimit));
}

function BlogsFeatured(props: Readonly<WidgetBlockProps>) {
  const posts = featuredPosts(props);
  if (!posts.length && !props.editorPreview) return null;
  const disabled = featuredPostLimit(props.widget.config.featuredLimit) === 0;
  return (
    <BlogsWidgetFrame className="blogs-index-highlight" widget={props.widget}>
      {posts.length ? (
        <FeaturedArticles {...props} posts={posts} />
      ) : (
        <div className="blogs-index-empty" role="status">
          {disabled
            ? props.language === "ar"
              ? "اختر عددًا أكبر من صفر لعرض المقالات المميزة."
              : "Set the featured count above zero to show articles."
            : props.language === "ar"
              ? "اختر مقالًا منشورًا وميّزه لعرضه هنا."
              : "Mark a published article as featured to display it here."}
        </div>
      )}
    </BlogsWidgetFrame>
  );
}

function RelatedArticles(props: Readonly<WidgetBlockProps>) {
  const { collections, editorPreview, language, page, privatePreview, widget } = props;
  // The editor and unpublished previews only have the public listing sample.
  const sample = editorPreview || privatePreview || page.purpose !== "BLOG_POST";
  const candidates = collections.blogListing?.relatedItems ?? (sample ? collections.blogPosts : []);
  const posts = otherArticles(candidates, page.id);
  if (!posts.length && !editorPreview) return null;
  const title = contentText(widget, "title");
  const headingId = title ? `${widget.id}-heading` : undefined;
  const presentation = blogsPresentation(widget);
  return (
    <BlogsWidgetFrame className="blogs-index-related" headingId={headingId} widget={widget}>
      <SectionHeading
        id={headingId}
        intensity={presentation.intensity}
        sectionMotion={presentation.motion}
        title={title}
      />
      {posts.length ? (
        <div className="blogs-index-grid">
          {posts.map((post) => (
            <BlogCard {...props} key={post.id} post={post} />
          ))}
        </div>
      ) : (
        <div className="blogs-index-empty" role="status">
          {language === "ar"
            ? "انشر مقالًا آخر ليظهر هنا."
            : "Publish another article to show it here."}
        </div>
      )}
    </BlogsWidgetFrame>
  );
}

function BlogsListing(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, collections, language, page, widget } = props;
  const source = collections.blogListing ?? fallbackBlogEnvelope(collections.blogPosts);
  const pageSize = articlePageSize(widget.config.pageSize);
  const envelope = props.editorPreview
    ? {
        ...source,
        items: source.items.slice(0, pageSize),
        pagination: {
          ...source.pagination,
          pageSize,
          totalPages: Math.max(1, Math.ceil(source.pagination.totalItems / pageSize))
        }
      }
    : source;
  const basePath = pagePath(page, language, bootstrap.defaultLanguage);
  const hasQuery = Boolean(envelope.query.q || envelope.query.category || envelope.query.tag);
  const emptyLabel = hasQuery
    ? contentText(widget, "noResultsLabel") ||
      (language === "ar" ? "لا توجد مقالات تطابق بحثك." : "No posts match your search.")
    : contentText(widget, "noPostsLabel") ||
      (language === "ar" ? "لا توجد مقالات منشورة بعد." : "No posts have been published yet.");
  return (
    <BlogsWidgetFrame className="blogs-index-listing" widget={widget}>
      {blogListingConfig(page).combinedWidgetId === widget.id ? (
        <FeaturedArticles {...props} posts={featuredPosts(props)} />
      ) : null}
      <BlogDiscovery
        basePath={basePath}
        language={language}
        preview={props.editorPreview}
        query={envelope.query}
        filters={
          <BlogFilters
            basePath={basePath}
            envelope={envelope}
            language={language}
            widget={widget}
          />
        }
      >
        {envelope.items.length ? (
          <div className="blogs-index-grid">
            {envelope.items.map((post) => (
              <BlogCard {...props} key={post.id} post={post} />
            ))}
          </div>
        ) : (
          <DiscoveryEmpty kind="articles" language={language} message={emptyLabel}>
            {hasQuery ? (
              <a href={basePath} data-clear-articles="">
                {language === "ar" ? "عرض كل المقالات" : "Show all articles"}
              </a>
            ) : null}
          </DiscoveryEmpty>
        )}
        <Pagination basePath={basePath} envelope={envelope} language={language} widget={widget} />
      </BlogDiscovery>
    </BlogsWidgetFrame>
  );
}

function BlogsCta(props: Readonly<WidgetBlockProps>) {
  const { widget } = props;
  const title = contentText(widget, "title");
  if (!title) return null;
  const presentation = blogsPresentation(widget);
  return (
    <BlogsWidgetFrame
      className="blogs-index-cta"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <SectionHeading
        description={contentText(widget, "description")}
        id={`${widget.id}-heading`}
        intensity={presentation.intensity}
        sectionMotion={presentation.motion}
        title={title}
      />
      <ActionBanner {...props} />
    </BlogsWidgetFrame>
  );
}

export function BlogsIndexWidget({
  presentation,
  ...props
}: Readonly<WidgetBlockProps & { presentation: BlogsCapablePublicWidgetPresentation }>) {
  switch (presentation.preset) {
    case "blogsIndexHero":
      return <BlogsHero {...props} />;
    case "blogsFeatured":
      return <BlogsFeatured {...props} />;
    case "blogsIndex":
      return <BlogsListing {...props} />;
    case "blogsRelated":
      return <RelatedArticles {...props} />;
    case "blogsIndexCta":
      return <BlogsCta {...props} />;
    default:
      return null;
  }
}
