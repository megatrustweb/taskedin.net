import { FeaturesIndexWidget } from "../features-index-widgets";
import type { WidgetBlockProps } from "../widget-types";

export function FeaturesWidgetFamily(props: Readonly<WidgetBlockProps>) {
  const presentation = props.widget.presentation;
  if (presentation.dispatch !== "features") {
    throw new Error(`Invalid Features widget dispatch: ${presentation.dispatch}`);
  }
  return <FeaturesIndexWidget {...props} presentation={presentation.value} />;
}
