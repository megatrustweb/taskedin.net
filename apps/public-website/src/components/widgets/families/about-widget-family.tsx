import { AboutWidget } from "../about-widgets";
import type { WidgetBlockProps } from "../widget-types";

export function AboutWidgetFamily(props: Readonly<WidgetBlockProps>) {
  const presentation = props.widget.presentation;
  if (presentation.dispatch !== "about") {
    throw new Error(`Invalid About widget dispatch: ${presentation.dispatch}`);
  }
  return <AboutWidget {...props} presentation={presentation.value} />;
}
