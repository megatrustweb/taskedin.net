import { readFileSync } from "node:fs";

import { renderToStaticMarkup } from "react-dom/server";
import { AdminI18nTestProvider } from "../../../../i18n/test-utils";
import { describe, expect, it, vi } from "vitest";

import type { WidgetEditorProps } from "../types";
import { CustomCodeEditor } from "./custom-code-editor";

function props(activeTab: WidgetEditorProps["activeTab"] = "content"): WidgetEditorProps {
  return {
    activeTab,
    customCodeDiagnostics: ["console: ready"],
    customCodePreview: {
      executeJavaScript: false,
      instanceToken: "11111111-1111-4111-8111-111111111111"
    },
    onChange: vi.fn(),
    onCustomCodePreviewCommand: vi.fn(),
    onResetToSaved: vi.fn(),
    value: {
      contentAr: { version: 1, html: "<p>عربي</p>", frameTitle: "محتوى عربي" },
      contentEn: { version: 1, html: "<p>English</p>", frameTitle: "English content" },
      config: {
        version: 1,
        css: "body { color: #222; }",
        javascript: "console.log('ready')",
        javascriptEnabled: true,
        frame: {
          layout: "contained",
          minHeight: 160,
          fallbackHeight: 480,
          maxHeight: 2400
        }
      },
      status: "ACTIVE"
    },
    widget: {
      id: "custom-section",
      ownerId: "page-1",
      blockDefinitionId: "custom-block",
      blockKey: "global.custom_code.sandboxed",
      blockNameAr: "كود مخصص",
      blockNameEn: "Custom code",
      category: "content",
      rendererDefinitionId: "custom-renderer",
      rendererKey: "custom_code",
      rendererSchema: {},
      contentAr: {},
      contentEn: {},
      config: {},
      ordering: 0,
      status: "ACTIVE",
      version: 1
    }
  };
}

describe("CustomCodeEditor", () => {
  it("opens Arabic fields with translated instructions and independent source values", () => {
    const markup = renderToStaticMarkup(
      <AdminI18nTestProvider locale="ar">
        <CustomCodeEditor {...props()} />
      </AdminI18nTestProvider>
    );
    expect(markup).toContain('id="custom-code-title-ar"');
    expect(markup).toContain("عنوان الإطار باللغة العربية");
    expect(markup).toContain("قبل النشر");
    expect(markup).not.toContain("English content");
  });
  it("shows one language selector, localized title, and HTML/CSS/JavaScript tabs", () => {
    const markup = renderToStaticMarkup(<CustomCodeEditor {...props()} />);

    expect(markup.match(/localized-language-select/g)?.length).toBe(3);
    expect(markup.match(/<button[^>]*class="localized-language-select"/g)).toHaveLength(1);
    expect(markup).toContain('aria-label="Frame title in English"');
    expect(markup).toContain('aria-label="Custom code source"');
    expect(markup).toContain(">HTML<");
    expect(markup).toContain(">CSS<");
    expect(markup).toContain(">JavaScript<");
    expect(markup).toContain("English content");
    expect(markup).toContain('data-custom-code-preview-status="true"');
    expect(markup).toContain("Not running");
  });

  it("shows allowlisted frame controls, UTF-8 meters, and persistent safety guidance", () => {
    const markup = renderToStaticMarkup(<CustomCodeEditor {...props("advanced")} />);

    expect(markup).toContain("Section width");
    expect(markup).toContain("Minimum height");
    expect(markup).toContain("Fallback height");
    expect(markup).toContain("Maximum height");
    expect(markup).toContain("Arabic HTML");
    expect(markup).toContain("Combined source");
    expect(markup).toContain("publicly inspectable");
    expect(markup).toContain("secrets or personal data");
    expect(markup).toContain("Networking, forms, and browser storage are blocked");
    expect(markup).toContain("tight loops can still affect this browser tab");
    expect(markup).toContain("SEO-critical");
    expect(markup).not.toContain("allow-same-origin");
    expect(markup).not.toContain("Content-Security-Policy");
  });

  it("keeps CodeMirror client-only and wires all manual preview lifecycle commands", () => {
    const source = [
      readFileSync(new URL("./custom-code-editor.tsx", import.meta.url), "utf8"),
      readFileSync(new URL("./custom-code-editor-panels.tsx", import.meta.url), "utf8")
    ].join("\n");

    expect(source).toContain("const LazyCodeMirrorField = dynamic(");
    expect(source).toContain('import("./code-mirror-field")');
    expect(source).toContain("ssr: false");
    expect(source).toContain('onCommand("run")');
    expect(source).toContain('onCommand("stop")');
    expect(source).toContain('onCommand("reload")');
    expect(source).toContain("onResetToSaved?.()");
    for (const key of ["stopped", "run", "full", "diagnostics", "truncated"]) {
      expect(source).toContain(`customCode.${key}`);
    }
    expect(source).not.toContain("dangerouslySetInnerHTML");
  });
});
