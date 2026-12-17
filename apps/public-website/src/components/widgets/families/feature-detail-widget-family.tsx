import { FeatureDetailWidget } from "../feature-detail-widgets";
import type { WidgetBlockProps } from "../widget-types";

export function FeatureDetailWidgetFamily(props: Readonly<WidgetBlockProps>) {
  const presentation = props.widget.presentation;
  if (presentation.dispatch !== "feature-detail") {
    throw new Error(`Invalid Feature Detail widget dispatch: ${presentation.dispatch}`);
  }
  return <FeatureDetailWidget {...props} presentation={presentation.value} />;
}
