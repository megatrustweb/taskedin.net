import { blockButtonStyle, cardButtonSlot } from "@taskedin/shared-types-validation/button-styles";
import type { PublicFeatureDetailRelatedContent } from "@taskedin/shared-types-validation";
import { ArrowRight } from "lucide-react";

import { localizedString, pagePath } from "../../lib/i18n";
import { featureCardTitle } from "../../lib/feature-card";
import type { PublicFeature } from "../../lib/types";
import { CmsLink } from "../ui/cms-link";
import { FeatureIcon } from "../ui/feature-icon";
import { SectionHeading } from "../ui/section-heading";
import { hasRenderableWidgetMedia, WidgetMedia } from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

export function resolveRelatedFeatures(
  props: Pick<WidgetBlockProps, "collections" | "page">,
  relatedFeaturePageIds: readonly string[]
) {
  const byPageId = new Map(
    props.collections.features
      .filter((feature) => feature.pageId !== props.page.id)
      .map((feature) => [feature.pageId, feature])
  );
  return relatedFeaturePageIds.flatMap((pageId) => {
    const feature = byPageId.get(pageId);
    return feature ? [feature] : [];
  });
}

function RelatedCard({
  content,
  feature,
  ...props
}: Readonly<
  Pick<WidgetBlockProps, "bootstrap" | "language" | "mediaById" | "widget"> & {
    content: PublicFeatureDetailRelatedContent;
    feature: PublicFeature;
  }
>) {
  const title = featureCardTitle(feature, props.language);
  const summary = localizedString(props.language, {
    ar: feature.summaryAr,
    en: feature.summaryEn
  });
  if (!title) return null;
  const iconMediaId = feature.iconMediaId ?? undefined;
  const hasIcon = hasRenderableWidgetMedia({
    fallbackAlt: "",
    language: props.language,
    mediaById: props.mediaById,
    mediaId: iconMediaId
  });

  return (
    <article className="feature-detail-related-card" role="listitem">
      <span aria-hidden="true" className="feature-detail-related-card__icon">
        {hasIcon ? (
          <span style={{ inlineSize: 24 }}>
            <WidgetMedia
              decorative
              language={props.language}
              mediaById={props.mediaById}
              mediaId={iconMediaId}
              sizes="24px"
            />
          </span>
        ) : (
          <FeatureIcon iconKey={feature.iconKey} size={24} strokeWidth={1.8} />
        )}
      </span>
      <h3>{title}</h3>
      {summary ? <p>{summary}</p> : null}
      <CmsLink
        buttonStyle={blockButtonStyle(
          props.widget.config,
          cardButtonSlot({ featurePageId: feature.pageId }, 0)
        )}
        href={pagePath(feature.page, props.language, props.bootstrap.defaultLanguage)}
        kind="internal"
        state="enabled"
        variant="text"
      >
        <span>{content.learnMoreLabel}</span>
        <ArrowRight aria-hidden className="feature-detail-directional-icon" size={17} />
      </CmsLink>
    </article>
  );
}

export function FeatureDetailRelated({
  content,
  features,
  headingId,
  ...props
}: Readonly<
  Pick<WidgetBlockProps, "bootstrap" | "language" | "mediaById" | "widget"> & {
    content: PublicFeatureDetailRelatedContent;
    features: PublicFeature[];
    headingId: string;
  }
>) {
  return (
    <>
      <SectionHeading
        description={content.description}
        eyebrow={content.eyebrow}
        id={headingId}
        title={content.title}
      />
      {features.length ? (
        <div className="feature-detail-related-grid" role="list">
          {features.map((feature) => (
            <RelatedCard content={content} feature={feature} key={feature.id} {...props} />
          ))}
        </div>
      ) : (
        <p role="status">
          {props.language === "ar"
            ? "اختر أربع خصائص منشورة من محرر القسم لعرض بطاقاتها هنا."
            : "Choose four published features in the section editor to show their cards here."}
        </p>
      )}
    </>
  );
}
