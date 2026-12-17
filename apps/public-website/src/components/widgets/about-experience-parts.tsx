import type { AboutTimelineItem } from "../interaction/about-origin-timeline.client";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { configText, itemObject, itemText, WidgetMedia } from "./home-widget-helpers";
import type { contentItems } from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

const aboutCapabilityTones = ["purple", "teal", "orange", "green", "lavender"] as const;

export function AboutCapabilityCard({
  item,
  index,
  language,
  mediaById
}: Readonly<{
  item: ReturnType<typeof contentItems>[number];
  index: number;
  language: WidgetBlockProps["language"];
  mediaById: WidgetBlockProps["mediaById"];
}>) {
  const object = itemObject(item);
  const label = itemText(item, "label", "title");
  const heading = itemText(item, "heading", "title", "label");
  const description = itemText(item, "description", "body");
  const mediaId = configText(object, "mediaId", "imageMediaId");
  return (
    <article
      className="home-feature-card about-capability-card"
      data-tone={
        configText(object, "tone") || aboutCapabilityTones[index % aboutCapabilityTones.length]
      }
      role="listitem"
    >
      <p className="home-feature-card__label home-feature-card__label--condensed">{label}</p>
      <p aria-hidden className="home-feature-card__condensed-title">
        {heading}
      </p>
      <div className="home-feature-card__expanded-panel">
        <div className="home-feature-card__copy">
          <p className="home-feature-card__label home-feature-card__label--expanded home-feature-card__copy-reveal">
            {label}
          </p>
          {heading ? <h3 className="home-feature-card__copy-reveal">{heading}</h3> : null}
          {description ? (
            <FormattedManagedText
              className="home-feature-card__description home-feature-card__copy-reveal"
              text={description}
            />
          ) : null}
        </div>
        {mediaId ? (
          <WidgetMedia
            fallbackAlt={heading || label}
            language={language}
            mediaById={mediaById}
            mediaId={mediaId}
            sizes="(max-width: 839px) 100vw, (max-width: 1199px) 55vw, 620px"
            wrapperClassName="home-feature-card__media"
          />
        ) : null}
      </div>
    </article>
  );
}

export function buildAboutTimelineItems({
  language,
  mediaById,
  steps,
  widgetId
}: Readonly<{
  language: WidgetBlockProps["language"];
  mediaById: WidgetBlockProps["mediaById"];
  steps: ReturnType<typeof contentItems>;
  widgetId: string;
}>): AboutTimelineItem[] {
  return steps.map((step, index) => {
    const object = itemObject(step);
    const date = itemText(step, "dateLabel", "date");
    const label = itemText(step, "label", "year");
    const title = itemText(step, "title");
    const description = itemText(step, "description", "body");
    const mediaId = configText(object, "mediaId", "imageMediaId");
    return {
      id: configText(object, "id") || `${widgetId}-${index}`,
      date,
      label,
      title,
      panel: (
        <>
          <div className="about-origin-timeline__card-copy">
            {date ? <p className="about-origin-timeline__date">{date}</p> : null}
            {label ? <p className="about-origin-timeline__label">{label}</p> : null}
            {title ? <h3>{title}</h3> : null}
            {description ? <FormattedManagedText text={description} /> : null}
          </div>
          {mediaId ? (
            <WidgetMedia
              fallbackAlt={title}
              language={language}
              mediaById={mediaById}
              mediaId={mediaId}
              sizes="(max-width: 839px) 92vw, 440px"
              wrapperClassName="about-origin-timeline__media"
            />
          ) : null}
        </>
      )
    };
  });
}
