import { describe, expect, it } from "vitest";

import { publicFaqResponseSchema, resolvePublicFaqs } from "./public-faqs.ts";

const category = {
  id: "faq-category-product",
  key: "product",
  nameAr: "المنتج",
  nameEn: "Product",
  ordering: 0
};

const item = {
  id: "faq-product-purpose",
  categoryKey: "product",
  questionAr: "فيمَ يُستخدم Taskedin؟",
  questionEn: "What is Taskedin used for?",
  answerAr: "<p>إجابة عربية مُدارة.</p>",
  answerEn: "<p>A managed English answer.</p>",
  showOnHome: true,
  ordering: 0,
  category,
  relatedAction: {
    kind: "internal" as const,
    labelAr: "استكشف المميزات",
    labelEn: "Explore features",
    page: {
      id: "page-features",
      titleAr: "المميزات",
      titleEn: "Features",
      slugAr: "features",
      slugEn: "features",
      parent: null
    }
  }
};

describe("public FAQ contracts", () => {
  it("accepts the additive bilingual category and related-action response", () => {
    expect(publicFaqResponseSchema.parse([item])).toEqual([item]);
  });

  it("accepts a safe external-link registry reference", () => {
    expect(
      publicFaqResponseSchema.parse([
        {
          ...item,
          relatedAction: {
            kind: "external",
            labelAr: "ابدأ التجربة",
            labelEn: "Start free trial",
            externalLinkKey: "free_trial"
          }
        }
      ])[0]?.relatedAction
    ).toMatchObject({ kind: "external", externalLinkKey: "free_trial" });
  });

  it("rejects unsafe keys and incomplete public records", () => {
    expect(resolvePublicFaqs([{ ...item, categoryKey: "javascript:alert(1)" }]).data).toBeNull();
    expect(resolvePublicFaqs([{ ...item, answerAr: "" }]).data).toBeNull();
  });
});
