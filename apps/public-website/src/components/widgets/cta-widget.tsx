import { inlineBenefits } from "./inline-benefits";
import {
  contentText,
  hasHeading,
  hasSafeWidgetAction,
  HomeWidgetFrame,
  WidgetActions,
  WidgetHeading
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

export function CtaWidget(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, language, widget } = props;
  const { config } = widget;
  const note = config.showNote !== false && contentText(widget, "supportNote");
  const benefits = inlineBenefits(props, "banner");
  const hasCopy = hasHeading(widget) || note;
  const hasActions = hasSafeWidgetAction({ bootstrap, language, widget });
  if (!hasCopy && !hasActions && !benefits) return null;
  return (
    <HomeWidgetFrame
      className="home-cta cta-band"
      headingId={`${widget.id}-heading`}
      widget={widget}
      width="full"
    >
      <div className="home-cta__content">
        {hasCopy ? (
          <div className="home-cta__copy">
            <WidgetHeading widget={widget} />
            {note ? <p className="home-cta__support-note">{note}</p> : null}
          </div>
        ) : null}
        {hasActions ? (
          <div className="home-cta__action-column">
            <WidgetActions bootstrap={bootstrap} language={language} widget={widget} />
            {benefits}
          </div>
        ) : (
          benefits
        )}
      </div>
    </HomeWidgetFrame>
  );
}
