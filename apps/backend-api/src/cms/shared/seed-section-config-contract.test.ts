import { describe, expect, it } from "vitest";

import { buildPublicAboutSeed } from "../../../../../packages/database/prisma/seed/public-about.ts";
import { buildPublicBlogsIndexSeed } from "../../../../../packages/database/prisma/seed/public-blogs.ts";
import { buildPublicContactSeed } from "../../../../../packages/database/prisma/seed/public-contact.ts";
import { buildPublicFaqsSeed } from "../../../../../packages/database/prisma/seed/public-faqs.ts";
import {
  buildPublicFeatureDetailWidgets,
  publicFeatureDetailSeeds
} from "../../../../../packages/database/prisma/seed/public-feature-details.ts";
import {
  buildPublicFeaturesIndexSeed,
  publicFeatureCategorySeeds,
  type PublicFeatureCategoryKey
} from "../../../../../packages/database/prisma/seed/public-features.ts";
import {
  buildPublicHomeSeed,
  publicHomeMediaRoles
} from "../../../../../packages/database/prisma/seed/public-home.ts";
import { buildPublicOnboardingSeed } from "../../../../../packages/database/prisma/seed/public-onboarding.ts";
import {
  buildPublicPolicySeed,
  publicPolicyPageSeeds
} from "../../../../../packages/database/prisma/seed/public-policy.ts";
import { buildPublicPricingSeed } from "../../../../../packages/database/prisma/seed/public-pricing.ts";
import { normalizeSectionConfig } from "./section-config-validation.js";

const mediaIds = Object.fromEntries(
  [...publicHomeMediaRoles, "about-product-dashboard", "about-section-icon", "contact-hero"].map(
    (role) => [role, `media-${role}`]
  )
);
const categoryIds = new Map<PublicFeatureCategoryKey, string>(
  publicFeatureCategorySeeds.map(({ key }) => [key, `category-${key}`])
);
const featurePageIds = new Map(
  publicFeatureDetailSeeds.map(({ key }) => [key, `feature-page-${key}`])
);

const groups: ReadonlyArray<
  readonly [string, readonly { key: string; config: Record<string, unknown> }[]]
> = [
  ["Home", buildPublicHomeSeed(mediaIds)],
  ["About", buildPublicAboutSeed(mediaIds)],
  ["Features", buildPublicFeaturesIndexSeed(categoryIds)],
  ["Blogs", buildPublicBlogsIndexSeed()],
  ["Onboarding", buildPublicOnboardingSeed()],
  ["FAQs", buildPublicFaqsSeed()],
  ["Contact", buildPublicContactSeed(mediaIds)],
  ["Pricing", buildPublicPricingSeed()],
  ...publicPolicyPageSeeds.map(({ pageKey }) => [pageKey, buildPublicPolicySeed(pageKey)] as const),
  ...publicFeatureDetailSeeds.map(
    (seed) => [seed.key, buildPublicFeatureDetailWidgets(seed, mediaIds, featurePageIds)] as const
  )
];

describe("canonical seed section configuration contracts", () => {
  for (const [name, widgets] of groups) {
    it(`${name} configuration satisfies the API write contract`, () => {
      for (const widget of widgets) {
        expect(
          () => normalizeSectionConfig(widget.key, widget.config),
          `${name}: ${widget.key}/${JSON.stringify(widget.config.presentation)}`
        ).not.toThrow();
      }
    });
  }
});
