import { describe, expect, it } from "vitest";

import { createAdminTranslator } from "./translator";

describe("Admin content collection localization", () => {
  const english = createAdminTranslator("en");
  const arabic = createAdminTranslator("ar");

  it("covers the generic loading, empty, error, success, and table-action states", () => {
    expect(english.t("content.collection.loading" as never, { collection: "FAQs" })).toBe(
      "Loading FAQs…"
    );
    expect(arabic.t("content.collection.loading" as never, { collection: "الأسئلة الشائعة" })).toBe(
      "جارٍ تحميل الأسئلة الشائعة…"
    );
    expect(arabic.t("content.collection.actions" as never)).toBe("الإجراءات");
    expect(arabic.t("content.collection.feedback.created" as never)).toBe("تم إنشاء السجل بنجاح.");
    expect(arabic.t("content.errors.load" as never)).toContain("تعذر تحميل");
  });

  it("covers FAQ category and Home-preview workflows", () => {
    expect(arabic.t("content.collections.faqs.title" as never)).toBe("الأسئلة الشائعة");
    expect(arabic.t("content.collections.faqCategories.title" as never)).toBe(
      "تصنيفات الأسئلة الشائعة"
    );
    expect(arabic.t("content.faq.homePreview.title" as never)).toBe(
      "معاينة الأسئلة الشائعة في الرئيسية"
    );
    expect(arabic.t("content.fields.relatedPageId" as never)).toBe("صفحة الإجراء المرتبط");
  });

  it("covers Onboarding videos and categories with editorial terminology", () => {
    expect(arabic.t("content.collections.onboardingVideos.title" as never)).toBe(
      "فيديوهات التهيئة والاستخدام"
    );
    expect(arabic.t("content.collections.onboardingCategories.title" as never)).toBe(
      "تصنيفات فيديوهات التهيئة"
    );
    expect(arabic.t("content.fields.uploadedMediaId" as never)).toBe("ملف الفيديو المرفوع");
    expect(arabic.t("content.fields.durationSeconds" as never)).toBe("المدة بالثواني");
  });

  it("keeps English parity for route-owned Feature and scheduled-Blog guidance", () => {
    expect(english.t("content.features.new.title" as never)).toBe("Add Feature");
    expect(english.t("content.blog.scheduled.title" as never)).toBe("Scheduled Blog Posts");
    expect(arabic.t("content.blog.scheduled.notice" as never)).toContain("خدمة المهام الخلفية");
  });
});
