import { describe, expect, it } from "vitest";

import { createAdminTranslator } from "../../i18n/translator";
import type { FeatureCategory, FeatureMetadata } from "../../lib/types";
import { featureDraft, featureValidationKey } from "./feature-pages";

describe("FeaturePagesManager draft", () => {
  it("preserves independently authored card CTA labels", () => {
    const feature = {
      categoryId: "category-one",
      ctaLabelAr: "اعرف المزيد",
      ctaLabelEn: "Learn more",
      iconKey: "layers",
      showOnIndex: true,
      summaryAr: "ملخص",
      summaryEn: "Summary"
    } as FeatureMetadata;
    const categories = [{ id: "category-one" }] as FeatureCategory[];

    expect(featureDraft(feature, categories)).toMatchObject({
      ctaLabelAr: "اعرف المزيد",
      ctaLabelEn: "Learn more"
    });
  });

  it("requires complete bilingual index metadata only when the card is public", () => {
    const categories = [{ id: "category-one" }] as FeatureCategory[];
    const hidden = featureDraft(undefined, categories);
    expect(featureValidationKey(hidden)).toBeNull();

    const visible = { ...hidden, showOnIndex: true };
    expect(featureValidationKey(visible)).toBe("content.features.validation.summary");
    expect(
      featureValidationKey({ ...visible, summaryAr: "ملخص", summaryEn: "Summary" })
    ).toBeNull();
  });

  it("localizes Feature metadata, visibility, feedback, and table actions", () => {
    const arabic = createAdminTranslator("ar");

    expect(arabic.t("content.features.title" as never)).toBe("المميزات");
    expect(arabic.t("content.features.visibility.visible" as never)).toBe("ظاهرة في الموقع");
    expect(arabic.t("content.features.actions.editCard" as never)).toBe("تعديل بطاقة الميزة");
    expect(arabic.t("content.features.feedback.saved" as never)).toBe(
      "تم حفظ بيانات بطاقة الميزة."
    );
  });
});
