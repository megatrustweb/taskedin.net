import { blockButtonStyle, cardButtonSlot } from "@taskedin/shared-types-validation/button-styles";
import type { PublicFeatureDetailMediaContent } from "@taskedin/shared-types-validation";
import { managedRotatingTextAtStep } from "@taskedin/shared-types-validation/managed-rotating-text";

import { FeatureDetailTour } from "../interaction/feature-detail-tour.client";
import { CmsLink } from "../ui/cms-link";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { ManagedText } from "../ui/managed-text";
import { SectionHeading } from "../ui/section-heading";
import { resolveRepeatedItemDestination, WidgetMedia } from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

export function FeatureDetailMedia({
  content,
  headingId,
  ...props
}: Readonly<WidgetBlockProps & { content: PublicFeatureDetailMediaContent; headingId: string }>) {
  const { language, mediaById, widget } = props;
  const layout = widget.config.featureDetailLayout;
  const tour = layout === "v3";
  const panels = content.mediaItems.map((item, index) => {
    const destination = resolveRepeatedItemDestination(props, item, "action");
    return {
      id: item.id,
      label: managedRotatingTextAtStep(item.title),
      panel: (
        <article
          className="feature-detail-media-card"
          key={item.id}
          role={tour ? undefined : "listitem"}
        >
          <WidgetMedia
            fallbackAlt={item.title}
            language={language}
            mediaById={mediaById}
            mediaId={item.mediaId}
            resilient
            sizes={
              tour || (layout === "v2" && item === content.mediaItems[0])
                ? "(min-width: 1440px) 1440px, 100vw"
                : "(max-width: 839px) 100vw, 33vw"
            }
            wrapperClassName="feature-detail-media-card__media"
          />
          <div className="feature-detail-media-card__copy">
            <h3>
              <ManagedText text={item.title} />
            </h3>
            <FormattedManagedText text={item.description} />
            {item.actionLabel && destination ? (
              <CmsLink
                buttonStyle={blockButtonStyle(widget.config, cardButtonSlot(item, index))}
                href={destination.href}
                kind={destination.kind}
                newTab={destination.newTab}
                state="enabled"
                variant="text"
              >
                {item.actionLabel}
              </CmsLink>
            ) : null}
          </div>
        </article>
      )
    };
  });
  return (
    <>
      <SectionHeading
        description={content.description}
        eyebrow={content.eyebrow}
        id={headingId}
        title={content.title}
      />
      {tour ? (
        <FeatureDetailTour language={language} views={panels} />
      ) : (
        <div className="feature-detail-media-grid" role="list">
          {panels.map(({ panel }) => panel)}
        </div>
      )}
    </>
  );
}
