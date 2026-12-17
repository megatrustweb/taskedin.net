import { PolicyWidget } from "../policy-widgets";
import type { WidgetBlockProps } from "../widget-types";

export function PolicyWidgetFamily(props: Readonly<WidgetBlockProps>) {
  const presentation = props.widget.presentation;
  if (presentation.dispatch !== "policy") {
    throw new Error(`Invalid Policy widget dispatch: ${presentation.dispatch}`);
  }
  return <PolicyWidget {...props} presentation={presentation.value} />;
}
