import { PricingPageWidget } from "../pricing-page-widgets";
import type { WidgetBlockProps } from "../widget-types";

export function PricingWidgetFamily(props: Readonly<WidgetBlockProps>) {
  const presentation = props.widget.presentation;
  if (presentation.dispatch !== "pricing") {
    throw new Error(`Invalid Pricing widget dispatch: ${presentation.dispatch}`);
  }
  return <PricingPageWidget {...props} presentation={presentation.value} />;
}
