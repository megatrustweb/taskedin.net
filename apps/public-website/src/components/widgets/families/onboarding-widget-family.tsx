import { OnboardingWidget } from "../onboarding-widgets";
import type { WidgetBlockProps } from "../widget-types";

export function OnboardingWidgetFamily(props: Readonly<WidgetBlockProps>) {
  const presentation = props.widget.presentation;
  if (presentation.dispatch !== "onboarding") {
    throw new Error(`Invalid Onboarding widget dispatch: ${presentation.dispatch}`);
  }
  return <OnboardingWidget {...props} presentation={presentation.value} />;
}
