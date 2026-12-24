import { AboutWidgetFamily } from "./families/about-widget-family";
import { BlogsWidgetFamily } from "./families/blogs-widget-family";
import { ContactWidgetFamily } from "./families/contact-widget-family";
import { FaqsWidgetFamily } from "./families/faqs-widget-family";
import { FeatureDetailWidgetFamily } from "./families/feature-detail-widget-family";
import { FeaturesWidgetFamily } from "./families/features-widget-family";
import { HomeWidgetFamily } from "./families/home-widget-family";
import { LegacyWidgetFamily } from "./families/legacy-widget-family";
import { OnboardingWidgetFamily } from "./families/onboarding-widget-family";
import { PolicyWidgetFamily } from "./families/policy-widget-family";
import { PricingWidgetFamily } from "./families/pricing-widget-family";
import { withSectionMedia } from "./section-media";
import type { ResolvedPublicWidgetPresentation, WidgetBlockProps } from "./widget-types";

function assertNeverPresentation(presentation: never): never {
  throw new Error(`Unhandled public widget presentation: ${String(presentation)}`);
}

export function WidgetBlock(input: Readonly<WidgetBlockProps>) {
  const props = withSectionMedia(input);
  const presentation: ResolvedPublicWidgetPresentation = props.widget.presentation;
  switch (presentation.dispatch) {
    case "about":
      return <AboutWidgetFamily {...props} />;
    case "blogs":
      return <BlogsWidgetFamily {...props} />;
    case "contact":
      return <ContactWidgetFamily {...props} />;
    case "home":
      return <HomeWidgetFamily {...props} />;
    case "features":
      return <FeaturesWidgetFamily {...props} />;
    case "feature-detail":
      return <FeatureDetailWidgetFamily {...props} />;
    case "pricing":
      return <PricingWidgetFamily {...props} />;
    case "policy":
      return <PolicyWidgetFamily {...props} />;
    case "onboarding":
      return <OnboardingWidgetFamily {...props} />;
    case "faqs":
      return <FaqsWidgetFamily {...props} />;
    case "legacy":
      return <LegacyWidgetFamily {...props} />;
    default:
      return assertNeverPresentation(presentation);
  }
}
