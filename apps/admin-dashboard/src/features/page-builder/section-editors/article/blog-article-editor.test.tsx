import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../../../i18n/test-utils";
import { AuthProvider } from "../../../../lib/auth-context";
import type { MediaFile } from "../../../../lib/types";
import {
  compositionPreviewImage,
  compositionPreviewMedia,
  sectionImageCategories,
  CompositionMediaContext
} from "../../composition-editor/composition-media";
import { toPreviewPage } from "../../composition-editor/use-preview-bridge";
import { pageSectionSaveInput } from "../../pages/page-editor-adapter";
import { getSectionEditorTabs, WidgetEditorRegistry } from "../registry";
import { ArticleSource } from "./article-source";
import type { SectionEditorSubject } from "../types";

const image = {
  id: "e218f9dd-b194-4fe1-9143-51b0668c7533",
  publicUrl: "/uploads/photo.png",
  mimeType: "image/png",
  category: "IMAGE",
  storageKey: "internal",
  storageProvider: "private",
  fileName: "source.png",
  fileType: "IMAGE",
  fileSize: 768,
  createdAt: "",
  updatedAt: ""
} satisfies MediaFile;

const widget: SectionEditorSubject = {
  id: "body",
  ownerId: "page",
  ownerKind: "page",
  blockDefinitionId: "body-block",
  blockKey: "body",
  blockNameAr: "المقال",
  blockNameEn: "Article",
  category: "content",
  rendererDefinitionId: "body-renderer",
  rendererKey: "blog_post_content",
  contentAr: {
    html: "<p>العربية</p>",
    figures: [{ mediaId: image.id, caption: "التعليق", html: "فقرة" }]
  },
  contentEn: {
    html: "<p>English</p>",
    figures: [{ mediaId: image.id, alt: "First", html: "Second paragraph" }]
  },
  config: { localPlaceholder: true, showTags: false },
  ordering: 1,
  status: "ACTIVE",
  version: 4
};

function render(
  locale: "en" | "ar",
  subject = widget,
  tab: "content" | "advanced" = "content",
  blogPost = true
) {
  return renderToStaticMarkup(
    <AdminI18nTestProvider locale={locale}>
      <AuthProvider>
        <CompositionMediaContext.Provider
          value={{
            media: [compositionPreviewImage(image)!],
            previewImage: vi.fn()
          }}
        >
          <ArticleSource.Provider
            value={
              blogPost
                ? {
                    titleAr: "عنوان المقال",
                    titleEn: "Inherited title",
                    blogPost: {
                      category: null,
                      tags: [],
                      excerptAr: "مقدمة المقال",
                      excerptEn: "Inherited intro",
                      coverMediaId: image.id
                    }
                  }
                : null
            }
          >
            <WidgetEditorRegistry
              activeTab={tab}
              value={subject}
              widget={{ ...subject, pagePurpose: blogPost ? "BLOG_POST" : "STANDARD" }}
              onChange={vi.fn()}
            />
          </ArticleSource.Provider>
        </CompositionMediaContext.Provider>
      </AuthProvider>
    </AdminI18nTestProvider>
  );
}

describe("article inspector and preview", () => {
  it.each(["ar", "en"] as const)(
    "edits an independent %s guide with media and no post settings",
    (language) => {
      const guide = { ...widget, rendererKey: "feature_guide", config: { showToc: true } };
      const markup = render(language, guide, "content", false);
      expect(markup).toMatch(/contentEditable="true"/i);
      expect(markup).not.toContain("&lt;p&gt;");
      expect(markup).toContain(language === "ar" ? "تحرير بملء الشاشة" : "Edit in full screen");
      expect(markup).toContain(language === "ar" ? "صف جديد أسفله" : "New row below");
      expect(markup).toContain(language === "ar" ? "دليل الميزة" : "Feature Guide");
      expect(markup).toContain(language === "ar" ? "إدراج صورة" : "Insert image");
      expect(markup).toContain('src="/uploads/photo.png"');
      expect(render(language, guide, "advanced", false)).not.toMatch(
        /Show tags|Author name|إظهار الوسوم/
      );
    }
  );
  it.each(["ar", "en"] as const)(
    "shows one localized text flow and structured image controls in %s",
    (locale) => {
      const markup = render(locale);
      const ar = locale === "ar";
      expect(markup).toMatch(/contentEditable="true"/i);
      expect(markup).not.toContain("&lt;p&gt;");
      expect(markup).toContain(ar ? "إدراج صورة" : "Insert image");
      expect(markup).toContain(ar ? "التعليق" : "First");
      expect(markup).toContain(ar ? "فقرة" : "Second paragraph");
      expect(markup).not.toContain(ar ? "Second paragraph" : "التعليق");
      expect(markup).toContain(ar ? 'dir="rtl"' : 'dir="ltr"');
      expect(markup).toContain('src="/uploads/photo.png"');
      expect(markup).toContain(ar ? "عنوان فهرس المقال" : "Table of contents heading");
      expect(markup).not.toContain("localPlaceholder");
    }
  );

  it.each(["ar", "en"] as const)(
    "shows inherited title, introduction and media without materializing a %s override",
    (locale) => {
      const hero = { ...widget, rendererKey: "inner_hero", contentAr: {}, contentEn: {} };
      const markup = render(locale, hero);
      expect(markup).toContain(locale === "ar" ? "عنوان المقال" : "Inherited title");
      expect(markup).toContain(locale === "ar" ? "مقدمة المقال" : "Inherited intro");
      expect(markup).toContain('src="/uploads/photo.png"');
      expect(hero.contentEn).toEqual({});
      expect(hero.contentAr).toEqual({});
      const override = render("en", {
        ...hero,
        contentEn: { titleOverride: "Independent title", descriptionOverride: "Independent intro" }
      });
      expect(override).toContain("Independent title");
      expect(override).toContain("Independent intro");
      expect(override).not.toContain("Inherited title");
      expect(override).not.toContain("Inherited intro");
    }
  );

  it("exposes the header overrides only on blog posts and keeps the legacy fields off the form", () => {
    const hero = {
      ...widget,
      rendererKey: "inner_hero",
      contentEn: { title: "Old", titleOverride: "New" }
    };
    const markup = render("en", hero);
    expect(getSectionEditorTabs({ ...hero, pagePurpose: "BLOG_POST" })).toEqual([
      "content",
      "style",
      "advanced"
    ]);
    expect(getSectionEditorTabs({ ...hero, pagePurpose: "STANDARD" })).toContain("style");
    expect(markup).toContain("Header introduction");
    expect(markup).toContain("New");
    expect(markup).not.toContain("Old");
    expect(render("en", hero, "advanced")).toContain("Show breadcrumbs");
    expect(render("en", hero, "content", false)).not.toContain("Header introduction");
  });

  it("exposes reader settings without accepting raw JSON", () => {
    const advanced = render("en", widget, "advanced");
    expect(advanced).toContain("Show table of contents");
    expect(advanced).toContain("Show copy link button");
    expect(advanced).toContain("Show article tags");
    expect(advanced).not.toContain("localPlaceholder");
  });

  it("keeps version checks and the original article linkage in the live preview", () => {
    const blogPost = { excerptEn: "Summary", authorNameAr: "كاتب" };
    const owner = {
      id: "page",
      purpose: "BLOG_POST",
      titleAr: "عنوان",
      titleEn: "Page",
      version: 15,
      status: "DRAFT",
      blogPost
    } as const;
    expect(toPreviewPage(owner, [widget])).toMatchObject({
      blogPost,
      widgets: [{ contentEn: widget.contentEn, config: widget.config }]
    });
    expect(pageSectionSaveInput(owner, widget, widget)).toEqual({
      expectedOwnerVersion: 15,
      expectedVersion: 4,
      contentAr: widget.contentAr,
      contentEn: widget.contentEn,
      config: widget.config
    });
  });

  it("allows public library videos inline without allowing them for image fields", () => {
    const video = {
      ...image,
      fileType: "VIDEO" as const,
      category: "VIDEO",
      mimeType: "video/mp4",
      publicUrl: "/uploads/demo.mp4"
    };
    expect(compositionPreviewImage(video)).toBeNull();
    expect(compositionPreviewMedia(image)).toEqual(compositionPreviewImage(image));
    expect(compositionPreviewMedia(video)).toEqual({
      id: image.id,
      url: video.publicUrl,
      mimeType: video.mimeType,
      variants: [],
      altTextEn: "",
      altTextAr: ""
    });
    expect(compositionPreviewMedia({ ...video, category: "DOCUMENT" })).toBeNull();
    expect(compositionPreviewMedia({ ...video, mimeType: "video/unsafe" })).toBeNull();
    expect(compositionPreviewMedia({ ...video, publicUrl: "javascript:alert(1)" })).toBeNull();
  });
  it("projects public image fields only and rejects a document or unsafe URL", () => {
    expect(compositionPreviewImage(image)).toEqual({
      id: image.id,
      url: image.publicUrl,
      mimeType: image.mimeType,
      variants: [],
      altTextAr: "",
      altTextEn: ""
    });
    expect(compositionPreviewImage({ ...image, fileType: "DOCUMENT" })).toBeNull();
    for (const category of ["LOGO", "ICON"] as const) {
      const artwork = { ...image, category };
      expect(compositionPreviewImage(artwork, sectionImageCategories)?.url).toBe(image.publicUrl);
      expect(compositionPreviewImage(artwork)).toBeNull();
    }
    expect(
      compositionPreviewImage({ ...image, category: "PDF" }, sectionImageCategories)
    ).toBeNull();
    expect(compositionPreviewImage({ ...image, publicUrl: "javascript:alert(1)" })).toBeNull();
  });
});
