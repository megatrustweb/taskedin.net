import { describe, expect, it } from "vitest";

import { createAdminTranslator } from "../../i18n/translator";
import {
  blogCategoryConfig,
  blogPostConfig,
  blogTagConfig,
  faqCategoryConfig,
  faqConfig,
  featureCategoryConfig,
  onboardingCategoryConfig,
  onboardingVideoConfig
} from "../../lib/collection-configs";
import {
  collectionConfigCopy,
  collectionFieldDirection,
  collectionFieldLabel,
  collectionFormValidationKey,
  groupCollectionFormFields,
  localizedCollectionValue,
  type AdminField
} from "./collection-manager";
import { filterCollectionItems } from "./collection-manager-table";
import type { AdminItem } from "./collection-manager-config";

describe("groupCollectionFormFields", () => {
  it("pairs matching Arabic and English fields without changing their persisted keys", () => {
    const fields: AdminField[] = [
      { key: "titleAr", label: "Title AR" },
      { key: "titleEn", label: "Title EN" },
      { key: "descriptionEn", label: "Description EN", kind: "textarea" },
      { key: "descriptionAr", label: "Description AR", kind: "textarea" },
      { key: "ordering", label: "Ordering", kind: "number" }
    ];

    expect(groupCollectionFormFields(fields)).toEqual([
      {
        kind: "localized",
        ar: fields[0],
        en: fields[1],
        key: "title",
        label: "Title"
      },
      {
        kind: "localized",
        ar: fields[3],
        en: fields[2],
        key: "description",
        label: "Description"
      },
      { kind: "single", field: fields[4] }
    ]);
  });

  it("leaves unpaired fields unchanged", () => {
    const field: AdminField = { key: "labelEn", label: "Label EN" };
    expect(groupCollectionFormFields([field])).toEqual([{ kind: "single", field }]);
  });

  it("groups Onboarding CTA labels into one bilingual editor", () => {
    expect(groupCollectionFormFields(onboardingVideoConfig.formFields)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          kind: "localized",
          key: "ctaLabel",
          label: "Card CTA label"
        })
      ])
    );
  });

  it("localizes collection definitions without changing API resource or field keys", () => {
    const arabic = createAdminTranslator("ar");

    expect(collectionConfigCopy(featureCategoryConfig, arabic)).toMatchObject({
      title: "تصنيفات المميزات",
      description: "إدارة بيانات تصنيفات المميزات باللغتين المستخدمة في قوائم المميزات."
    });
    expect(featureCategoryConfig.endpoint).toBe("feature-categories");
    expect(featureCategoryConfig.formFields.map((field) => field.key)).toContain("slugAr");
    expect(collectionFieldLabel(featureCategoryConfig.formFields[0]!, arabic)).toBe(
      "الاسم بالعربية"
    );
  });

  it("uses professional Arabic for FAQ validation, statuses, and collection values", () => {
    const arabic = createAdminTranslator("ar");
    const missingRequired = collectionFormValidationKey(
      faqConfig.formFields,
      Object.fromEntries(faqConfig.formFields.map((field) => [field.key, ""]))
    );

    expect(missingRequired).toBe("content.validation.required");
    expect(localizedCollectionValue("PUBLISHED", { key: "status", label: "Status" }, arabic)).toBe(
      "منشورة"
    );
    expect(localizedCollectionValue(true, { key: "showOnHome", label: "Home" }, arabic)).toBe(
      "نعم"
    );
  });

  it("keeps technical content fields LTR in both interface directions", () => {
    expect(collectionFieldDirection({ key: "slugAr", label: "Slug AR" })).toBe("ltr");
    expect(collectionFieldDirection({ key: "videoSourceUrl", label: "URL" })).toBe("ltr");
    expect(collectionFieldDirection({ key: "settings", label: "Settings", kind: "json" })).toBe(
      "ltr"
    );
    expect(collectionFieldDirection({ key: "descriptionAr", label: "Description" })).toBe(
      "content"
    );
  });

  it("localizes Onboarding readiness requirements and grouped field labels", () => {
    const arabic = createAdminTranslator("ar");
    const grouped = groupCollectionFormFields(onboardingVideoConfig.formFields, arabic);

    expect(grouped).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: "localized", key: "ctaLabel", label: "نص زر البطاقة" })
      ])
    );
    expect(
      onboardingVideoConfig.readinessRules?.map((rule) =>
        rule.labelKey ? arabic.t(rule.labelKey) : rule.label
      )
    ).toEqual(["فيديو قابل للتشغيل", "صورة مصغرة", "مدة الفيديو", "تصنيف"]);
  });

  it("gives every content collection and field a stable message key", () => {
    const configs = [
      featureCategoryConfig,
      blogPostConfig,
      blogCategoryConfig,
      blogTagConfig,
      faqConfig,
      faqCategoryConfig,
      onboardingVideoConfig,
      onboardingCategoryConfig
    ];

    for (const config of configs) {
      expect(config.titleKey).toMatch(/^content\./);
      expect(config.descriptionKey).toMatch(/^content\./);
      expect(config.emptyTitleKey).toMatch(/^content\./);
      expect(
        [...config.listFields, ...config.formFields]
          .filter((field) => !field.labelKey)
          .map((field) => `${config.endpoint}:${field.key}`)
      ).toEqual([]);
    }
  });
});

describe("Block collection table filters", () => {
  it("finds either locale and combines search with the persisted item status", () => {
    const items: AdminItem[] = [
      {
        id: "published-faq",
        questionEn: "Existing entry",
        questionAr: "سؤال",
        status: "PUBLISHED"
      },
      { id: "draft-faq", questionEn: "Draft entry", questionAr: "سؤال", status: "DRAFT" }
    ];

    expect(filterCollectionItems(faqConfig, items, " سؤال ", "DRAFT")).toEqual([items[1]]);
    expect(filterCollectionItems(faqConfig, items, "EXISTING", "")).toEqual([items[0]]);
    expect(filterCollectionItems(faqConfig, items, "EXISTING", "DRAFT")).toEqual([]);
  });
});
