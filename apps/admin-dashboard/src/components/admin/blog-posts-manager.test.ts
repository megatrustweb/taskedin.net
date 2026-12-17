import { describe, expect, it } from "vitest";
import { createAdminTranslator } from "../../i18n/translator";
import {
  blogPostForm,
  blogPostPayload,
  blogPostValidationKey,
  localizedBlogPostValue
} from "./blog-posts-manager";

describe("BlogPostsManager payload", () => {
  it("preserves independent bilingual editorial fields and normalizes taxonomy", () => {
    const form = blogPostForm();
    Object.assign(form, {
      titleAr: " عنوان عربي ",
      titleEn: " English title ",
      slugAr: "arabic-slug",
      slugEn: "english-slug",
      authorNameAr: "كاتب",
      authorNameEn: "Author",
      ctaLabelAr: " اقرأ المقال ",
      ctaLabelEn: " Read article ",
      readingTimeMinutesAr: "7",
      readingTimeMinutesEn: "5",
      tagIds: ["tag-one", "tag-one", "tag-two"],
      isFeatured: true,
      featuredOrder: "2"
    });

    expect(blogPostPayload(form)).toMatchObject({
      authorNameAr: "كاتب",
      authorNameEn: "Author",
      ctaLabelAr: "اقرأ المقال",
      ctaLabelEn: "Read article",
      featuredOrder: 2,
      isFeatured: true,
      readingTimeMinutesAr: 7,
      readingTimeMinutesEn: 5,
      tagIds: ["tag-one", "tag-two"],
      titleAr: "عنوان عربي",
      titleEn: "English title"
    });

    form.ctaLabelAr = "";
    form.ctaLabelEn = "   ";
    expect(blogPostPayload(form)).toMatchObject({ ctaLabelAr: null, ctaLabelEn: null });
  });

  it("validates bilingual identity and scheduling before submission", () => {
    const form = blogPostForm();

    expect(blogPostValidationKey(form)).toBe("content.blog.validation.requiredIdentity");

    Object.assign(form, {
      titleAr: "عنوان",
      titleEn: "Title",
      slugAr: "arabic-title",
      slugEn: "english-title",
      scheduledAt: "not-a-date"
    });
    expect(blogPostValidationKey(form)).toBe("content.blog.validation.invalidSchedule");

    form.scheduledAt = "2026-10-01T10:00";
    expect(blogPostValidationKey(form)).toBeNull();
  });

  it("presents Blog taxonomy and scheduling copy in professional Arabic", () => {
    const arabic = createAdminTranslator("ar");

    expect(arabic.t("content.blog.title" as never)).toBe("مقالات المدونة");
    expect(arabic.t("content.blog.fields.scheduledAt" as never)).toBe("موعد النشر المجدول");
    expect(arabic.t("content.blog.fields.tags" as never)).toBe("الوسوم");
    expect(arabic.t("content.blog.empty" as never)).toBe("لا توجد مقالات حتى الآن");
  });

  it("prefers the active interface language while preserving the authored fallback", () => {
    expect(localizedBlogPostValue("ar", "عنوان عربي", "English title", "غير متاح")).toBe(
      "عنوان عربي"
    );
    expect(localizedBlogPostValue("en", "عنوان عربي", "", "Unavailable")).toBe("عنوان عربي");
  });
});
