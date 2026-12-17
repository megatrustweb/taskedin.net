import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { AdminColorSchemeProvider } from "../../components/shell/admin-color-scheme-provider";
import type { MediaFile } from "../../lib/types";
import * as popupPreviewFrame from "./popup-preview-frame";
import { createEmptyPopupForm } from "./popup-editor-state";
import type { PopupCampaignDetail } from "./types";

type PreviewFrameState = { error: string | null; instance: number; ready: boolean };
type PreviewFrameAction = { type: "error" | "ready" | "retry" };

function recoveryApi() {
  return popupPreviewFrame as unknown as {
    PopupPreviewFailure?: (props: { onRetry: () => void }) => React.ReactNode;
    reducePopupPreviewFrame?: (
      state: PreviewFrameState,
      action: PreviewFrameAction
    ) => PreviewFrameState;
  };
}

describe("PopupPreviewFrame", () => {
  it("uses the protected preview bridge with responsive widths and current form projection", () => {
    const source = readFileSync(new URL("./popup-preview-frame.tsx", import.meta.url), "utf8");
    expect(source).toContain("popupFormToPreview");
    expect(source).not.toContain("requestTypes");
    expect(source).toContain('mode: "popup"');
    expect(source).toContain("usePreviewBridge");
    expect(source).toContain("390");
    expect(source).toContain("768");
    expect(source).toContain("1440");
    expect(source).toContain("useOptionalAdminI18n");
    expect(source).toContain("usePreviewAppearance");
    expect(source).toContain("<PreviewToolbarControls");
    expect(source).toContain("colorScheme,");
    expect(source).not.toContain('colorScheme: "system"');
    expect(source).toContain("data-popup-content-language={language}");
    expect(source).toContain('t("popups.preview.notice")');
    expect(source).not.toContain("error instanceof Error ? error.message");
    expect(source).not.toContain('<main className="visual-canvas-workspace">');
  });

  it("remounts the iframe after an error and can become ready without losing editor state", () => {
    const { PopupPreviewFailure, reducePopupPreviewFrame } = recoveryApi();
    expect(reducePopupPreviewFrame).toBeTypeOf("function");
    expect(PopupPreviewFailure).toBeTypeOf("function");
    if (!reducePopupPreviewFrame || !PopupPreviewFailure) return;

    const failed = reducePopupPreviewFrame(
      { error: null, instance: 2, ready: true },
      { type: "error" }
    );
    expect(failed).toEqual({
      error: "The public preview is unavailable.",
      instance: 2,
      ready: false
    });

    const retried = reducePopupPreviewFrame(failed, { type: "retry" });
    expect(retried).toEqual({ error: null, instance: 3, ready: false });
    expect(reducePopupPreviewFrame(retried, { type: "ready" })).toEqual({
      error: null,
      instance: 3,
      ready: true
    });

    const markup = renderToStaticMarkup(createElement(PopupPreviewFailure, { onRetry() {} }));
    expect(markup).toContain('role="alert"');
    expect(markup).toContain("The public preview is unavailable.");
    expect(markup).toContain("Retry public preview");
  });

  it("keeps Admin chrome direction separate from the explicit popup content language", () => {
    const form = createEmptyPopupForm();
    form.name = { ar: "عرض خاص", en: "Special offer" };
    form.headline = { ar: "عرض خاص", en: "Special offer" };
    form.imageAlt = { ar: "صورة العرض", en: "Offer image" };
    form.sharedMediaId = "media-1";
    const media = [
      {
        id: "media-1",
        category: "IMAGE",
        fileName: "offer.webp",
        fileSize: 100,
        fileType: "IMAGE",
        height: 900,
        mimeType: "image/webp",
        publicUrl: "/uploads/offer.webp",
        storageKey: "offer.webp",
        storageProvider: "local",
        width: 1200,
        createdAt: "2026-09-29T00:00:00.000Z",
        updatedAt: "2026-09-29T00:00:00.000Z"
      }
    ] as MediaFile[];
    const campaign = {
      id: "popup-1",
      nameAr: "عرض خاص",
      nameEn: "Special offer",
      publicRevision: 2
    } as PopupCampaignDetail;
    const shared = {
      campaign,
      defaultLanguage: "ar" as const,
      externalLinks: [],
      form,
      media,
      pages: [],
      previewBaseUrl: "https://taskedin.test"
    };

    const arabicAdmin = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <AdminColorSchemeProvider initialPreference="dark">
          <popupPreviewFrame.PopupPreviewFrame {...shared} initialLanguage="en" />
        </AdminColorSchemeProvider>
      </AdminI18nTestProvider>
    );
    const englishAdmin = renderToStaticMarkup(
      <AdminI18nTestProvider locale="en">
        <AdminColorSchemeProvider initialPreference="system">
          <popupPreviewFrame.PopupPreviewFrame {...shared} initialLanguage="ar" />
        </AdminColorSchemeProvider>
      </AdminI18nTestProvider>
    );

    expect(arabicAdmin).toContain('class="standalone-page-preview" dir="rtl"');
    expect(arabicAdmin).toContain('data-popup-content-language="en"');
    expect(arabicAdmin).toContain("العودة إلى محرر النافذة المنبثقة");
    expect(englishAdmin).toContain('class="standalone-page-preview" dir="ltr"');
    expect(englishAdmin).toContain('data-popup-content-language="ar"');
    expect(englishAdmin).toContain("Back to popup editor");
  });
});
