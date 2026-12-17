import { describe, expect, it } from "vitest";

import {
  publicOnboardingResponseSchema,
  publicOnboardingVideoUrlSchema,
  resolvePublicOnboarding
} from "./public-onboarding.ts";

const response = {
  categories: [
    {
      id: "category-1",
      key: "getting-started",
      nameAr: "البدء",
      nameEn: "Getting Started",
      ordering: 0
    }
  ],
  items: [
    {
      id: "tutorial-1",
      titleAr: "مقدمة إلى Taskedin",
      titleEn: "Introduction to Taskedin",
      descriptionAr: null,
      descriptionEn: "A local onboarding tutorial.",
      ctaLabelAr: "شاهد الدرس",
      ctaLabelEn: "Watch tutorial",
      category: {
        id: "category-1",
        key: "getting-started",
        nameAr: "البدء",
        nameEn: "Getting Started",
        ordering: 0
      },
      durationSeconds: null,
      isFeatured: true,
      ordering: 0,
      videoSourceUrl: null,
      uploadedMediaId: null,
      thumbnailMediaId: null
    }
  ],
  media: []
};

describe("public onboarding contract", () => {
  it("accepts the strict bilingual collection envelope", () => {
    expect(publicOnboardingResponseSchema.safeParse(response).success).toBe(true);
    expect(resolvePublicOnboarding(response).data).toEqual(response);
  });

  it("normalizes omitted legacy CTA labels to null during rolling deployments", () => {
    const legacyResponse = {
      ...response,
      items: response.items.map((item) => {
        const legacyItem: Partial<typeof item> = { ...item };
        delete legacyItem.ctaLabelAr;
        delete legacyItem.ctaLabelEn;
        return legacyItem;
      })
    };

    expect(resolvePublicOnboarding(legacyResponse).data?.items[0]).toMatchObject({
      ctaLabelAr: null,
      ctaLabelEn: null
    });
  });

  it("rejects unsafe links, invalid durations, and unknown response properties", () => {
    expect(publicOnboardingVideoUrlSchema.safeParse("http://example.com/video").success).toBe(
      false
    );
    expect(
      publicOnboardingResponseSchema.safeParse({
        ...response,
        items: [{ ...response.items[0], durationSeconds: 0 }]
      }).success
    ).toBe(false);
    expect(publicOnboardingResponseSchema.safeParse({ ...response, secret: "no" }).success).toBe(
      false
    );
  });
});
