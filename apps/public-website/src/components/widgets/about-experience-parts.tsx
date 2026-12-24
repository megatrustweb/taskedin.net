import { BlockIcon } from "../ui/block-icon";
import type { AboutTimelineItem } from "../interaction/about-origin-timeline.client";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { configText, itemObject, itemText, WidgetMedia } from "./home-widget-helpers";
import type { contentItems } from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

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

type AboutItem = ReturnType<typeof contentItems>[number];
export function WorkspaceExamples({ items }: Readonly<{ items: AboutItem[] }>) {
  if (!items.length) return null;
  return (
    <ul className="about-brands__examples">
      {items.map((entry, index) => {
        const item = itemObject(entry);
        const label = itemText(item, "label");
        const text = itemText(item, "description");
        if (!label && !text) return null;
        return (
          <li key={configText(item, "id") || index}>
            <BlockIcon iconKey={configText(item, "iconKey") || "layers"} size={22} />
            <div>
              {label ? <h3>{label}</h3> : null}
              {text ? <FormattedManagedText text={text} /> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
