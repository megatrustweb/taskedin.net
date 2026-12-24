import { contentText, WidgetActions } from "./home-widget-helpers";
import { inlineBenefits } from "./inline-benefits";
import type { WidgetBlockProps } from "./widget-types";

export function ActionBanner(props: Readonly<WidgetBlockProps>) {
  const note = contentText(props.widget, "supportNote");
  return (
    <div className="action-banner">
      <WidgetActions {...props} showUnavailable />
      {note ? <p className="action-banner__note">{note}</p> : null}
      {inlineBenefits(props, "hero")}
    </div>
  );
}
