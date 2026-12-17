import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { AdminI18nTestProvider } from "../../../i18n/test-utils";
import { AdminColorSchemeProvider } from "../../../components/shell/admin-color-scheme-provider";
import type { CompositionOwner, SectionEditorSubject } from "./types";
import { StandaloneCompositionPreview } from "./standalone-composition-preview";
import * as canvas from "./preview-canvas";

const owner: CompositionOwner = {
  id: "block-1",
  titleAr: "واجهة",
  titleEn: "Home Hero",
  status: "ACTIVE",
  version: 2
};

const section: SectionEditorSubject = {
  id: "block-1-default",
  ownerId: "block-1",
  blockDefinitionId: "block-1",
  blockKey: "home.hero.homeHeroV2",
  blockNameAr: "واجهة الرئيسية",
  blockNameEn: "Home Hero",
  category: "hero",
  rendererDefinitionId: "renderer-1",
  rendererKey: "hero",
  contentAr: { title: "عنوان عربي" },
  contentEn: { title: "English title" },
  config: {},
  ordering: 0,
  status: "ACTIVE",
  version: 2
};

describe("StandaloneCompositionPreview", () => {
  it("uses the shared session-local appearance control and forwards its resolved preference", () => {
    const source = readFileSync(new URL("./preview-canvas.tsx", import.meta.url), "utf8");
    expect(source).toContain("usePreviewAppearance");
    expect(source).toContain("<PreviewToolbarControls");
    expect(source).toContain("colorScheme,");
    expect(source).not.toContain('colorScheme: "system"');
  });

  it("renders a protected read-only preview with a route-specific return link", () => {
    const markup = renderToStaticMarkup(
      <AdminColorSchemeProvider initialPreference="system">
        <StandaloneCompositionPreview
          backHref="/pages/blocks/block-1"
          backLabel="Back to Block editor"
          media={[]}
          owner={owner}
          previewBaseUrl="http://localhost:3000"
          sections={[section]}
          subtitle="1 default Section · Active"
          title="Home Hero"
        />
      </AdminColorSchemeProvider>
    );

    expect(markup).toContain("available only to signed-in Admin users");
    expect(markup).toContain('href="/pages/blocks/block-1"');
    expect(markup).toContain("Back to Block editor");
    expect(markup).toContain("Home Hero");
    expect(markup).not.toContain("Composition Sections and settings");
  });

  it("supplies an isolated sandbox token without enabling scripts in read-only previews", () => {
    const preview = vi.spyOn(canvas, "PreviewCanvas");
    try {
      renderToStaticMarkup(
        <AdminColorSchemeProvider initialPreference="system">
          <StandaloneCompositionPreview
            backHref="/pages/blocks"
            backLabel="Back"
            media={[]}
            owner={owner}
            previewBaseUrl="https://preview.example.test"
            sections={[
              {
                ...section,
                ownerKind: "block",
                blockKey: "global.custom_code.sandboxed",
                rendererKey: "custom_code",
                config: { javascriptEnabled: true }
              }
            ]}
            subtitle="Read-only preview"
            title="Sandbox"
          />
        </AdminColorSchemeProvider>
      );
      expect(preview.mock.calls[0]?.[0].customCodePreview).toEqual({
        [section.id]: {
          executeJavaScript: false,
          instanceToken: expect.stringMatching(
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
          )
        }
      });
    } finally {
      preview.mockRestore();
    }
  });

  it.each([
    ["block", section.blockKey, "ar", true],
    ["block", "unregistered", "ar", false],
    ["page", section.blockKey, "en", false],
    ["template", section.blockKey, "en", false]
  ] as const)("scopes the %s preview for %s", (ownerKind, blockKey, language, isolated) => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AdminColorSchemeProvider initialPreference="dark">
          <StandaloneCompositionPreview
            backHref="/pages/blocks"
            backLabel="العودة"
            media={[]}
            owner={owner}
            previewBaseUrl="https://preview.example.test"
            sections={[{ ...section, ownerKind, blockKey }]}
            subtitle="معاينة"
            title="واجهة"
          />
        </AdminColorSchemeProvider>
      </AdminI18nTestProvider>
    );
    expect(markup).toContain(`data-preview-language="${language}"`);
    const frameUrl = markup.match(/<iframe[^>]* src="([^"]+)"/u)?.[1];
    expect(frameUrl).toBe(
      `https://preview.example.test/admin-preview?adminLocale=ar${isolated ? "&amp;block=" + blockKey : ""}`
    );
  });

  it("localizes protected chrome without changing the independently selected preview direction", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AdminColorSchemeProvider initialPreference="dark">
          <StandaloneCompositionPreview
            backHref="/pages/blocks/block-1"
            backLabel="العودة إلى محرر القسم"
            initialPreviewLanguage="en"
            media={[]}
            owner={owner}
            previewBaseUrl="http://localhost:3000"
            sections={[section]}
            subtitle="قسم افتراضي واحد · نشط"
            title="واجهة الرئيسية"
          />
        </AdminColorSchemeProvider>
      </AdminI18nTestProvider>
    );

    expect(markup).toContain('data-admin-direction="rtl"');
    expect(markup).toContain('data-preview-language="en"');
    expect(markup).toContain("هذه المعاينة المحمية متاحة فقط لمستخدمي لوحة الإدارة المسجلين");
  });
});
