import { blockMetadata } from "@taskedin/shared-types-validation";
import { describe, expect, it } from "vitest";
import {
  publicCollectionKeys,
  type PublicCollectionKey
} from "../../lib/public-collection-requirements";
import { previewCollections } from "./preview-collections";

const requiredByBlock: Record<string, PublicCollectionKey> = {
  "about.cards_grid.aboutCapabilities": "features",
  "home.cards_grid.featuresWheelV2": "features",
  "home.cards_grid.showcaseSlider": "features",
  "home.feature_listing.capabilityColumns": "features",
  "home.feature_listing.useCasesSlider": "features",
  "features_index.feature_listing.featuresIndexGrid": "features",
  "feature_detail.feature_detail_hero.featureDetailHero": "features",
  "feature_detail.feature_listing.featureDetailRelated": "features",
  "home.blog_listing.default": "blog",
  "blog_index.blog_listing.blogsFeatured": "blog",
  "blog_index.blog_listing.blogsIndex": "blog",
  "blog_post.inner_hero.default": "blog",
  "blog_post.blog_post_content.default": "blog",
  "blog_post.blog_listing.blogsRelated": "blog",
  "home.faq_accordion.default": "faqs",
  "faq.faq_accordion.faqsDirectory": "faqs",
  "pricing.faq_accordion.pricingFaq": "faqs",
  "home.pricing_teaser.default": "pricing",
  "pricing.pricing_plans.pricingPlans": "pricing",
  "pricing.comparison_table.pricingComparison": "pricing",
  "onboarding.onboarding_videos.onboardingLibrary": "onboarding",
  "contact.service_request_form.contactServiceRequest": "requestTypes"
};

describe("isolated Block preview collections", () => {
  it.each(Object.keys(blockMetadata))("loads only required data for %s", (key) => {
    const required = requiredByBlock[key];
    expect([...previewCollections(key)]).toEqual(required ? [required] : []);
  });

  it("preserves all collections for Pages, Templates and unrecognised requests", () => {
    for (const value of [undefined, "", "constructor", "home.unknown", ["home.hero.homeHeroV2"]]) {
      expect([...previewCollections(value)]).toEqual(publicCollectionKeys);
    }
  });
});
