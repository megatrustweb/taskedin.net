import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { customCodeDiagnosticsMessage } from "./admin-custom-code-preview";
import { isPreviewState } from "./admin-live-preview.client";

describe("Responsive composition preview", () => {
  it("accepts landscape phones and portrait monitors within safe viewport limits", () => {
    const accepts = (viewportHeight: number) =>
      isPreviewState({
        adminLocale: "en",
        colorScheme: "system",
        language: "ar",
        media: [],
        mode: "composition",
        page: { id: "home", widgets: [] },
        viewportHeight
      });
    for (const height of [240, 390, 900, 1366, 3840]) expect(accepts(height)).toBe(true);
    for (const height of [239, 900.5, 3841, Infinity, NaN]) expect(accepts(height)).toBe(false);
  });
});

describe("Article preview messages", () => {
  it("binds article details to the current page and rejects malformed collection fields", () => {
    const accepts = (blogPost: unknown) =>
      isPreviewState({
        adminLocale: "ar",
        colorScheme: "light",
        language: "en",
        media: [],
        mode: "composition",
        page: { id: "story", purpose: "BLOG_POST", widgets: [], blogPost },
        viewportHeight: 900
      });
    expect(accepts({ pageId: "story", excerptEn: "Preview", tags: [] })).toBe(true);
    expect(accepts({ pageId: "another" })).toBe(false);
    expect(accepts({ pageId: "story", tags: [null] })).toBe(false);
    expect(accepts({ pageId: "story", excerptAr: {} })).toBe(false);
  });
});

describe("Admin popup live preview", () => {
  it("uses the real popup preview mode with isolated form submission", () => {
    const source = readFileSync(
      new URL("./admin-live-preview.client.tsx", import.meta.url),
      "utf8"
    );
    expect(source).toContain("<PromotionalPopup");
    expect(source).toContain("preview");
    expect(source).toContain("captureSubmit");
    expect(source).not.toContain("pageId={preview");
  });

  it("accepts strict custom-code runtime metadata only for composition preview", () => {
    const payload = {
      adminLocale: "en",
      colorScheme: "dark",
      language: "en",
      media: [],
      mode: "composition",
      page: {
        id: "page-1",
        widgets: [
          {
            id: "section-1",
            customCodePreview: {
              executeJavaScript: false,
              instanceToken: "22222222-2222-4222-8222-222222222222"
            },
            widgetDefinition: { key: "custom_code" }
          }
        ]
      },
      viewportHeight: 900
    };

    expect(isPreviewState(payload)).toBe(true);
    expect(isPreviewState({ ...payload, colorScheme: "sepia" })).toBe(false);
    const category = {
      id: "cat",
      nameAr: "المهام",
      nameEn: "Tasks",
      slugAr: "مهام",
      slugEn: "tasks",
      iconKey: "check-square"
    };
    expect(isPreviewState({ ...payload, featureCategories: [category] })).toBe(true);
    expect(
      isPreviewState({ ...payload, featureCategories: [{ ...category, iconKey: "unregistered" }] })
    ).toBe(false);
    expect(
      isPreviewState({ ...payload, featureCategories: [{ ...category, storageKey: "internal" }] })
    ).toBe(false);
    const payloadWithoutColorScheme: Record<string, unknown> = { ...payload };
    delete payloadWithoutColorScheme.colorScheme;
    expect(isPreviewState(payloadWithoutColorScheme)).toBe(false);
    expect(
      isPreviewState({
        ...payload,
        page: {
          id: "page-1",
          widgets: [
            {
              id: "section-1",
              customCodePreview: { executeJavaScript: false, instanceToken: "bad" },
              widgetDefinition: { key: "custom_code" }
            }
          ]
        }
      })
    ).toBe(false);
    expect(isPreviewState({ ...payload, mode: "thumbnail" })).toBe(false);
    expect(
      isPreviewState({
        ...payload,
        page: {
          id: "page-1",
          widgets: [
            {
              id: "section-1",
              customCodePreview: {
                executeJavaScript: false,
                instanceToken: "22222222-2222-4222-8222-222222222222"
              },
              widgetDefinition: { key: "rich_text" }
            }
          ]
        }
      })
    ).toBe(false);
    expect(
      isPreviewState({
        ...payload,
        page: {
          id: "page-1",
          widgets: [
            {
              id: "section-1",
              customCodePreview: Object.create({ executeJavaScript: false }),
              widgetDefinition: { key: "custom_code" }
            }
          ]
        }
      })
    ).toBe(false);
  });

  it("builds a bounded diagnostic relay envelope without source fields", () => {
    expect(
      customCodeDiagnosticsMessage("section-1", "22222222-2222-4222-8222-222222222222", {
        type: "console",
        level: "warn",
        message: "Preview warning"
      })
    ).toEqual({
      type: "taskedin:custom-code-diagnostics",
      sectionId: "section-1",
      instanceToken: "22222222-2222-4222-8222-222222222222",
      diagnostic: { type: "console", level: "warn", message: "Preview warning" }
    });
  });
});
