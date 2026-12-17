import { ContactWidget } from "../contact-widgets";
import type { WidgetBlockProps } from "../widget-types";

export function ContactWidgetFamily(props: Readonly<WidgetBlockProps>) {
  const presentation = props.widget.presentation;
  if (presentation.dispatch !== "contact") {
    throw new Error(`Invalid Contact widget dispatch: ${presentation.dispatch}`);
  }
  return <ContactWidget {...props} presentation={presentation.value} />;
}
