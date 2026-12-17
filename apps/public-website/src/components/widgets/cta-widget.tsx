import { ChecklistMark } from "../ui/checklist-mark";
import {
  contentItems,
  contentText,
  itemText,
  hasHeading,
  hasSafeWidgetAction,
  HomeWidgetFrame,
  WidgetActions,
  WidgetHeading
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

export function CtaWidget({ bootstrap, language, widget }: Readonly<WidgetBlockProps>) {
  if (!hasHeading(widget) && !hasSafeWidgetAction({ bootstrap, language, widget })) {
    return null;
  }
  return (
    <HomeWidgetFrame
      className="home-cta cta-band"
      headingId={`${widget.id}-heading`}
      widget={widget}
      width="full"
    >
      <div className="home-cta__content">
        <div className="home-cta__copy">
          <WidgetHeading widget={widget} />
          {contentText(widget, "supportNote") ? (
            <p className="home-cta__support-note">{contentText(widget, "supportNote")}</p>
          ) : null}
        </div>
        <div className="home-cta__action-column">
          <WidgetActions bootstrap={bootstrap} language={language} widget={widget} />
          {contentItems(widget, "benefits").length ? (
            <ul className="home-cta__benefits">
              {contentItems(widget, "benefits").map((benefit, index) => {
                const label = typeof benefit === "string" ? benefit : itemText(benefit, "label");
                return label ? (
                  <li key={`${label}-${index}`}>
                    <ChecklistMark size={16} />
                    {label}
                  </li>
                ) : null;
              })}
            </ul>
          ) : null}
        </div>
      </div>
    </HomeWidgetFrame>
  );
}
