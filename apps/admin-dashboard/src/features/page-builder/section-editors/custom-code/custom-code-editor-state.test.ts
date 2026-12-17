import {
  CUSTOM_CODE_COMBINED_MAX_BYTES,
  CUSTOM_CODE_FIELD_MAX_BYTES
} from "@taskedin/shared-types-validation";
import { describe, expect, it } from "vitest";

import type { SectionEditorValue } from "../types";
import {
  canRunCustomCodePreview,
  customCodeByteMeters,
  parseCustomCodeEditorValue,
  toSectionEditorValue,
  updateCustomCodeFrame,
  updateCustomCodeFrameTitle,
  updateCustomCodeHtml,
  updateCustomCodeJavascriptEnabled,
  updateCustomCodeSharedSource
} from "./custom-code-editor-state";

function editorValue(): SectionEditorValue {
  return {
    contentAr: { version: 1, html: "<p>عربي</p>", frameTitle: "محتوى عربي" },
    contentEn: { version: 1, html: "<p>English</p>", frameTitle: "English content" },
    config: {
      version: 1,
      css: "p { color: rebeccapurple; }",
      javascript: "console.log('preview')",
      javascriptEnabled: false,
      frame: {
        layout: "contained",
        minHeight: 160,
        fallbackHeight: 480,
        maxHeight: 2400
      }
    },
    status: "ACTIVE"
  };
}

describe("custom-code editor state", () => {
  it("retains outer backgrounds when recovering a draft or changing iframe settings", () => {
    const value = editorValue();
    const sectionBackground = {
      version: 1,
      fill: { type: "solid", color: "#123456" },
      decorations: []
    };
    value.config.sectionBackground = sectionBackground;
    const parsed = parseCustomCodeEditorValue(value);
    expect(parsed.issues).toEqual([]);
    const edited = updateCustomCodeFrame(parsed.draft, "layout", "full_bleed");
    expect(toSectionEditorValue(edited, value.status).config.sectionBackground).toEqual(
      sectionBackground
    );
    value.config.version = 0;
    expect(parseCustomCodeEditorValue(value).draft.config.sectionBackground).toEqual(
      sectionBackground
    );
  });

  it("applies strict defaults to an empty persisted value", () => {
    const parsed = parseCustomCodeEditorValue({
      contentAr: {},
      contentEn: {},
      config: {},
      status: "DRAFT"
    });

    expect(parsed.draft).toEqual({
      contentAr: { version: 1, html: "", frameTitle: "محتوى مخصص" },
      contentEn: { version: 1, html: "", frameTitle: "Custom content" },
      config: {
        version: 1,
        css: "",
        javascript: "",
        javascriptEnabled: false,
        frame: {
          layout: "contained",
          minHeight: 160,
          fallbackHeight: 480,
          maxHeight: 2400
        }
      }
    });
    expect(parsed.issues.length).toBeGreaterThan(0);
  });

  it("preserves localized HTML/title independently while CSS and JavaScript remain shared", () => {
    const initial = parseCustomCodeEditorValue(editorValue()).draft;
    const arabic = updateCustomCodeHtml(initial, "ar", "<section>نسخة جديدة</section>");
    const titled = updateCustomCodeFrameTitle(arabic, "ar", "عنوان جديد");

    expect(titled.contentAr).toEqual({
      version: 1,
      html: "<section>نسخة جديدة</section>",
      frameTitle: "عنوان جديد"
    });
    expect(titled.contentEn).toEqual(initial.contentEn);
    expect(titled.config.css).toBe(initial.config.css);
    expect(titled.config.javascript).toBe(initial.config.javascript);

    const shared = updateCustomCodeSharedSource(titled, "css", ".card { display: grid; }");
    expect(shared.contentAr).toEqual(titled.contentAr);
    expect(shared.contentEn).toEqual(titled.contentEn);
    expect(shared.config.css).toBe(".card { display: grid; }");
  });

  it("supports only the allowlisted frame transitions", () => {
    const initial = parseCustomCodeEditorValue(editorValue()).draft;
    const fullBleed = updateCustomCodeFrame(initial, "layout", "full_bleed");
    const minimum = updateCustomCodeFrame(fullBleed, "minHeight", 320);
    const fallback = updateCustomCodeFrame(minimum, "fallbackHeight", 640);
    const maximum = updateCustomCodeFrame(fallback, "maxHeight", 1600);

    expect(maximum.config.frame).toEqual({
      layout: "full_bleed",
      minHeight: 320,
      fallbackHeight: 640,
      maxHeight: 1600
    });
  });

  it("measures UTF-8 bytes for Arabic and emoji and reports field/combined limits", () => {
    const initial = parseCustomCodeEditorValue(editorValue()).draft;
    const withUnicode = updateCustomCodeHtml(initial, "ar", "ع😀");
    const meters = customCodeByteMeters(withUnicode);

    expect(meters.htmlAr).toEqual({ bytes: 6, limit: CUSTOM_CODE_FIELD_MAX_BYTES, over: false });
    expect(meters.combined.limit).toBe(CUSTOM_CODE_COMBINED_MAX_BYTES);
    expect(meters.combined.bytes).toBe(
      meters.htmlAr.bytes + meters.htmlEn.bytes + meters.css.bytes + meters.javascript.bytes
    );
  });

  it("falls back safely for invalid persisted fields and exposes bounded field paths", () => {
    const parsed = parseCustomCodeEditorValue({
      ...editorValue(),
      contentAr: { version: 99, html: ["not", "source"], frameTitle: 42 },
      config: {
        version: 1,
        css: "body {}",
        javascript: "",
        javascriptEnabled: "yes",
        frame: {
          layout: "remote",
          minHeight: 999,
          fallbackHeight: 1,
          maxHeight: 2
        },
        sandbox: "allow-same-origin"
      }
    } as unknown as SectionEditorValue);

    expect(parsed.draft.contentAr).toEqual({
      version: 1,
      html: "",
      frameTitle: "محتوى مخصص"
    });
    expect(parsed.draft.config.frame).toEqual({
      layout: "contained",
      minHeight: 160,
      fallbackHeight: 480,
      maxHeight: 2400
    });
    expect(parsed.issues.length).toBeGreaterThan(0);
    expect(parsed.issues.every(({ path }) => /^[a-zA-Z0-9.[\]]+$/.test(path))).toBe(true);
    expect(parsed.issues.join(" ")).not.toContain("allow-same-origin");
  });

  it("enables manual preview only when stored JavaScript is enabled", () => {
    const initial = parseCustomCodeEditorValue(editorValue()).draft;

    expect(canRunCustomCodePreview(initial)).toBe(false);
    expect(canRunCustomCodePreview(updateCustomCodeJavascriptEnabled(initial, true))).toBe(true);
  });

  it("converts to the existing Section value without ephemeral preview state", () => {
    const original = editorValue();
    const draft = updateCustomCodeJavascriptEnabled(
      parseCustomCodeEditorValue(original).draft,
      true
    );
    const result = toSectionEditorValue(draft, original.status);

    expect(result.status).toBe("ACTIVE");
    expect(result.config.javascriptEnabled).toBe(true);
    expect(result).not.toHaveProperty("instanceToken");
    expect(result).not.toHaveProperty("executeJavaScript");
    expect(result).not.toHaveProperty("diagnostics");
  });
});
