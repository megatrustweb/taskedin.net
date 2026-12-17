import { FaqsWidget } from "../faqs-widgets";
import type { WidgetBlockProps } from "../widget-types";

export function FaqsWidgetFamily(props: Readonly<WidgetBlockProps>) {
  const presentation = props.widget.presentation;
  if (presentation.dispatch !== "faqs") {
    throw new Error(`Invalid FAQs widget dispatch: ${presentation.dispatch}`);
  }
  return <FaqsWidget {...props} presentation={presentation.value} />;
}
