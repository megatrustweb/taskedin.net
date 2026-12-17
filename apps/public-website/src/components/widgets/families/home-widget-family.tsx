import { AppStoreWidget } from "../app-store-widget";
import { BenefitsWidget } from "../benefits-widget";
import { BlogWidget } from "../blog-widget";
import { CardsGridWidget } from "../cards-grid-widget";
import { CompanyProfileWidget } from "../company-profile-widget";
import { CtaWidget } from "../cta-widget";
import { FaqWidget } from "../faq-widget";
import { FeatureListingWidget } from "../feature-listing-widget";
import { FeaturesWheelWidget } from "../features-wheel-widget";
import { HeroWidget } from "../hero-widget";
import { LogoGridWidget } from "../logo-grid-widget";
import { PricingWidget } from "../pricing-widget";
import type { HomeCapablePublicWidgetPresentation, WidgetBlockProps } from "../widget-types";

export function HomeWidgetFamily(props: Readonly<WidgetBlockProps>) {
  const presentation = props.widget.presentation;
  if (presentation.dispatch !== "home") {
    throw new Error(`Invalid Home widget dispatch: ${presentation.dispatch}`);
  }
  return <HomeWidget {...props} presentation={presentation.value} />;
}

function HomeWidget({
  presentation,
  ...props
}: Readonly<WidgetBlockProps & { presentation: HomeCapablePublicWidgetPresentation }>) {
  switch (presentation.widgetKey) {
    case "hero": {
      switch (presentation.preset) {
        case "homeHeroV2":
          return <HeroWidget {...props} />;
        default:
          return assertNeverHomeWidget(presentation);
      }
    }
    case "cards_grid": {
      switch (presentation.preset) {
        case "featuresWheelV2":
          return <FeaturesWheelWidget {...props} />;
        case "showcaseSlider":
        case "solutionTabs":
        case "testimonialCarousel":
          return <CardsGridWidget {...props} />;
        default:
          return assertNeverHomeWidget(presentation);
      }
    }
    case "benefits": {
      switch (presentation.preset) {
        case "mediaSplit":
        case "editorialFeature":
          return <BenefitsWidget {...props} />;
        default:
          return assertNeverHomeWidget(presentation);
      }
    }
    case "feature_listing": {
      switch (presentation.preset) {
        case "capabilityColumns":
        case "useCasesSlider":
          return <FeatureListingWidget {...props} />;
        default:
          return assertNeverHomeWidget(presentation);
      }
    }
    case "pricing_teaser":
      return <PricingWidget {...props} />;
    case "app_store_links": {
      switch (presentation.preset) {
        case "mobileShowcase":
        case "storeDownload":
          return <AppStoreWidget {...props} />;
        default:
          return assertNeverHomeWidget(presentation);
      }
    }
    case "logo_grid":
      return <LogoGridWidget {...props} />;
    case "blog_listing":
      return <BlogWidget {...props} />;
    case "company_profile_download":
      return <CompanyProfileWidget {...props} />;
    case "faq_accordion":
      return <FaqWidget {...props} />;
    case "cta_banner":
      return <CtaWidget {...props} />;
    default:
      return assertNeverHomeWidget(presentation);
  }
}

function assertNeverHomeWidget(presentation: never): never {
  throw new Error(`Unhandled Home widget presentation: ${String(presentation)}`);
}
