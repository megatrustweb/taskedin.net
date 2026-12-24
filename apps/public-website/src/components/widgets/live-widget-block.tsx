import { withSectionMedia } from "./section-media";
import type { ResolvedPublicWidgetPresentation, WidgetBlockProps } from "./widget-types";

function assertNeverPresentation(presentation: never): never {
  throw new Error(`Unhandled public widget presentation: ${String(presentation)}`);
}

export async function LiveWidgetBlock(input: Readonly<WidgetBlockProps>) {
  const props = withSectionMedia(input);
  const presentation: ResolvedPublicWidgetPresentation = props.widget.presentation;
  switch (presentation.dispatch) {
    case "about": {
      const { AboutWidgetFamily } = await import("./families/about-widget-family");
      return <AboutWidgetFamily {...props} />;
    }
    case "blogs": {
      const { BlogsWidgetFamily } = await import("./families/blogs-widget-family");
      return <BlogsWidgetFamily {...props} />;
    }
    case "contact": {
      const { ContactWidgetFamily } = await import("./families/contact-widget-family");
      return <ContactWidgetFamily {...props} />;
    }
    case "home": {
      const { HomeWidgetFamily } = await import("./families/home-widget-family");
      return <HomeWidgetFamily {...props} />;
    }
    case "features": {
      const { FeaturesWidgetFamily } = await import("./families/features-widget-family");
      return <FeaturesWidgetFamily {...props} />;
    }
    case "feature-detail": {
      const { FeatureDetailWidgetFamily } = await import("./families/feature-detail-widget-family");
      return <FeatureDetailWidgetFamily {...props} />;
    }
    case "pricing": {
      const { PricingWidgetFamily } = await import("./families/pricing-widget-family");
      return <PricingWidgetFamily {...props} />;
    }
    case "policy": {
      const { PolicyWidgetFamily } = await import("./families/policy-widget-family");
      return <PolicyWidgetFamily {...props} />;
    }
    case "onboarding": {
      const { OnboardingWidgetFamily } = await import("./families/onboarding-widget-family");
      return <OnboardingWidgetFamily {...props} />;
    }
    case "faqs": {
      const { FaqsWidgetFamily } = await import("./families/faqs-widget-family");
      return <FaqsWidgetFamily {...props} />;
    }
    case "legacy": {
      const { LegacyWidgetFamily } = await import("./families/legacy-widget-family");
      return <LegacyWidgetFamily {...props} />;
    }
    default:
      return assertNeverPresentation(presentation);
  }
}
