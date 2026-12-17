import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";

import {
  BlockDefaultsEditor,
  blockDefaultOwner,
  blockDefaultSection,
  mergeBlockDirtySources
} from "./block-editor-page";
import { mapBlockEditorFailure } from "./block-editor-validation";
import { AuthProvider } from "../../../lib/auth-context";
import { ApiClientError } from "../../../lib/api-client";
import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { createAdminTranslator } from "../../../i18n/translator";
import { AdminColorSchemeProvider } from "../../../components/shell/admin-color-scheme-provider";
import type { BlockDefinition } from "../types";
import {
  blockDefinitionToPreviewSummary,
  buildBlockThumbnailPayload
} from "../composition-editor/block-preview-thumbnail";
import { toPreviewPage } from "../composition-editor/use-preview-bridge";
import { getSectionEditorTabs, WidgetEditorRegistry } from "../section-editors/registry";

const block: BlockDefinition = {
  id: "block-1",
  key: "home.hero.homeHeroV2",
  nameAr: "واجهة الرئيسية — عرض الجهاز",
  nameEn: "Home Hero — Device Showcase",
  descriptionAr: "الوصف",
  descriptionEn: "Description",
  category: "hero",
  styleKey: "homeHeroV2",
  status: "ACTIVE",
  version: 3,
  updatedAt: "2026-08-28T08:00:00.000Z",
  rendererDefinitionId: "renderer-1",
  usage: { pageCount: 4, templateCount: 2 },
  defaultContentAr: { title: "عنوان عربي مستقل" },
  defaultContentEn: { title: "Independent English title" },
  defaultConfig: { presentation: { preset: "homeHeroV2" } },
  catalogRevision: 1,
  schemaVersion: 1,
  renderer: { id: "renderer-1", key: "hero", schema: {} },
  previewMedia: []
};

describe("BlockDefaultsEditor", () => {
  it.each(["ar", "en"] as const)(
    "previews and edits article defaults in %s without changing page metadata",
    (locale) => {
      const hero: BlockDefinition = {
        ...block,
        key: "blog_post.inner_hero.default",
        renderer: { ...block.renderer, key: "inner_hero" },
        defaultConfig: { mediaId: "cover", showBreadcrumbs: true }
      };
      const section = blockDefaultSection(hero);
      const owner = blockDefaultOwner(hero);
      expect(getSectionEditorTabs(section)).toEqual(["content", "style", "advanced"]);
      const markup = renderToStaticMarkup(
        <AdminI18nTestProvider locale={locale}>
          <AuthProvider>
            <WidgetEditorRegistry widget={section} value={section} onChange={vi.fn()} />
          </AuthProvider>
        </AdminI18nTestProvider>
      );
      expect(markup).toContain(locale === "ar" ? "مقدمة مخصصة لرأس المقال" : "Header introduction");
      const thumbnail = buildBlockThumbnailPayload(
        blockDefinitionToPreviewSummary(hero),
        locale,
        "light"
      );
      for (const page of [thumbnail.page, toPreviewPage(owner, [section])]) {
        expect(page).toMatchObject({
          titleAr: hero.defaultContentAr.title,
          titleEn: hero.defaultContentEn.title,
          purpose: "BLOG_POST",
          blogPost: { pageId: page.id, tags: [{ tag: { nameEn: "Sample tag" } }] },
          widgets: [{ config: hero.defaultConfig }]
        });
      }
      expect(owner).not.toHaveProperty("blogPost");
      expect(toPreviewPage(owner, [{ ...section, ownerKind: "page" }])).not.toHaveProperty(
        "blogPost"
      );
    }
  );

  it.each([
    ["feature_detail.media_gallery.featureDetailMedia", "FEATURE_DETAIL"],
    ["features_index.feature_listing.featuresIndexGrid", "FEATURES_INDEX"],
    ["blog_post.blog_post_content.default", "BLOG_POST"],
    ["blog_index.blog_listing.blogsIndex", "BLOG_INDEX"],
    ["global.custom_code.sandboxed", undefined]
  ])("uses the registered namespace for %s regardless of category", (key, purpose) => {
    const candidate = { ...block, key: key!, category: "media" };
    expect(blockDefaultSection(candidate).pagePurpose).toBe(purpose);
    expect(blockDefaultOwner(candidate).purpose).toBe(purpose);
  });

  it("keeps bilingual defaults independent in the synthesized preview Section", () => {
    expect(blockDefaultSection(block)).toMatchObject({
      contentAr: { title: "عنوان عربي مستقل" },
      contentEn: { title: "Independent English title" },
      rendererKey: "hero",
      blockKey: "home.hero.homeHeroV2"
    });
  });

  it("shows read-only technical identity, future-copy notice, and no structural controls", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AdminColorSchemeProvider initialPreference="system">
          <AuthProvider>
            <BlockDefaultsEditor
              block={block}
              onSave={vi.fn()}
              previewBaseUrl="https://public.taskedin.test"
            />
          </AuthProvider>
        </AdminColorSchemeProvider>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain("Defaults for future additions");
    expect(markup).toContain('role="status"');
    expect(markup).toContain('aria-label="Defaults for future additions"');
    expect(markup).toContain('aria-label="Dismiss notice"');
    expect(markup).toContain('aria-label="Section settings"');
    expect(markup).toContain("home.hero.homeHeroV2");
    expect(markup).toContain("renderer-1");
    expect(markup).toContain("hero");
    expect(markup).toContain("Home Hero — Device Showcase");
    expect(markup).not.toContain("Add Section from Blocks Library");
    expect(markup).not.toContain("Delete Section");
    expect(markup).not.toContain("Duplicate Section");
    expect(markup).not.toContain("Back to Sections");
  });

  it("maps localized, config, and unknown save issues into the Block inspector", () => {
    const failure = mapBlockEditorFailure(
      new ApiClientError("invalid", 400, {
        issues: [
          { code: "REQUIRED", path: "contentEn.title" },
          { code: "INVALID", path: "config.presentation.preset" },
          { code: "INVALID", path: "unexpected.value" }
        ]
      }),
      blockDefaultSection(block),
      createAdminTranslator("en")
    );

    expect(failure.issues[0]).toMatchObject({
      fieldId: "widget-title",
      language: "en",
      panel: "content"
    });
    expect(failure.issues[1]).toMatchObject({
      fieldId: "widget-style-panel",
      panel: "style"
    });
    expect(failure.issues[2]).toMatchObject({
      fieldId: "section-inspector-panel",
      panel: "content"
    });
  });

  it("retains Block draft sources for the shared navigation guard until save succeeds", () => {
    const dirty = [{ dirty: true, id: "section-1", label: "Hero" }];
    expect(mergeBlockDirtySources(dirty)).toEqual(dirty);

    const source = readFileSync(new URL("./block-editor-page.tsx", import.meta.url), "utf8");
    expect(source).toContain("useEditorNavigationGuard");
    expect(source).toContain("onDirtySectionsChange={setDirtySources}");
    expect(source).toContain("<UnsavedChangesDialog");
  });
});
