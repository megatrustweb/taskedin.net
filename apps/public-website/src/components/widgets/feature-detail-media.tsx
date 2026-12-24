import { blockButtonStyle, cardButtonSlot } from "@taskedin/shared-types-validation/button-styles";
import type { PublicFeatureDetailMediaContent } from "@taskedin/shared-types-validation";
import { managedRotatingTextAtStep } from "@taskedin/shared-types-validation/managed-rotating-text";

import { resolvePublicMediaUrl } from "../../lib/public-media";
import { FeatureDetailTourIsland } from "../interaction/feature-detail-tour-island.client";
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
    const media = mediaById.get(item.mediaId);
    const video = media?.mimeType.startsWith("video/") && resolvePublicMediaUrl(media.url);
    const destination = resolveRepeatedItemDestination(props, item, "action");
    const alt = language === "ar" ? media?.altTextAr : media?.altTextEn;
    const caption = language === "ar" ? media?.captionAr : media?.captionEn;
    const label = item.title
      ? managedRotatingTextAtStep(item.title)
      : alt || (language === "ar" ? "العرض " : "View ") + (index + 1);
    const hasCopy = Boolean(item.title || item.description || (item.actionLabel && destination));
    return {
      id: item.id,
      label,
      panel: (
        <article
          className="feature-detail-media-card"
          data-media-only={!hasCopy || undefined}
          key={item.id}
          role={tour ? undefined : "listitem"}
        >
          {video ? (
            <div className="feature-detail-media-card__media">
              <video
                aria-label={alt || label}
                aria-description={caption && caption !== (alt || label) ? caption : undefined}
                controls
                playsInline
                preload="none"
                src={video}
              />
            </div>
          ) : (
            <WidgetMedia
              fallbackAlt={label}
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
          )}
          {hasCopy && (
            <div className="feature-detail-media-card__copy">
              {item.title && (
                <h3>
                  <ManagedText text={item.title} />
                </h3>
              )}
              {item.description && <FormattedManagedText text={item.description} />}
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
          )}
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
        <FeatureDetailTourIsland language={language} views={panels} />
      ) : (
        <div className="feature-detail-media-grid" role="list">
          {panels.map(({ panel }) => panel)}
        </div>
      )}
    </>
  );
}
