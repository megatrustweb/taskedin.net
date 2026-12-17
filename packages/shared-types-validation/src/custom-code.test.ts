import { describe, expect, it } from "vitest";

import {
  CUSTOM_CODE_BLOCK_KEY,
  CUSTOM_CODE_COMBINED_MAX_BYTES,
  CUSTOM_CODE_FIELD_MAX_BYTES,
  CUSTOM_CODE_MAX_INSTANCES,
  CUSTOM_CODE_PRESET,
  CUSTOM_CODE_RENDERER_KEY,
  customCodeConfigSchema,
  customCodeLocalizedContentSchema,
  customCodePublicConfigSchema,
  customCodePublicContentSchema,
  defaultCustomCodeConfig,
  defaultCustomCodeLocalizedContent,
  parseCustomCodeWrite,
  publicCustomCodeSourceSchema
} from "./custom-code.ts";

const pageWidgetId = "11111111-1111-4111-8111-111111111111";
const instanceToken = "22222222-2222-4222-8222-222222222222";

function validWrite() {
  return {
    contentAr: { version: 1 as const, html: "<section>مرحبًا</section>", frameTitle: "محتوى مخصص" },
    contentEn: {
      version: 1 as const,
      html: "<section>Hello</section>",
      frameTitle: "Custom content"
    },
    config: {
      version: 1 as const,
      css: ".card { color: rebeccapurple; }",
      javascript: "document.body.dataset.ready = 'true';",
      javascriptEnabled: false,
      frame: {
        layout: "contained" as const,
        minHeight: 160 as const,
        fallbackHeight: 480 as const,
        maxHeight: 2400 as const
      }
    }
  };
}

function issuePaths(result: ReturnType<typeof parseSafely>) {
  return result.success ? [] : result.error.issues.map((issue) => issue.path.join("."));
}

function parseSafely(value: unknown) {
  try {
    return { success: true as const, data: parseCustomCodeWrite(value) };
  } catch (error) {
    return {
      success: false as const,
      error: error as { issues: Array<{ path: PropertyKey[] }> }
    };
  }
}

describe("custom-code storage contracts", () => {
  it("exposes the one approved renderer, preset, Block identity, and limits", () => {
    expect({
      renderer: CUSTOM_CODE_RENDERER_KEY,
      preset: CUSTOM_CODE_PRESET,
      block: CUSTOM_CODE_BLOCK_KEY,
      instances: CUSTOM_CODE_MAX_INSTANCES,
      fieldBytes: CUSTOM_CODE_FIELD_MAX_BYTES,
      combinedBytes: CUSTOM_CODE_COMBINED_MAX_BYTES
    }).toEqual({
      renderer: "custom_code",
      preset: "sandboxed",
      block: "global.custom_code.sandboxed",
      instances: 3,
      fieldBytes: 65_536,
      combinedBytes: 262_144
    });
  });

  it("provides independent localized blank-HTML defaults and a safe shared config", () => {
    expect(defaultCustomCodeLocalizedContent("ar")).toEqual({
      version: 1,
      html: "",
      frameTitle: "محتوى مخصص"
    });
    expect(defaultCustomCodeLocalizedContent("en")).toEqual({
      version: 1,
      html: "",
      frameTitle: "Custom content"
    });
    expect(defaultCustomCodeConfig()).toEqual({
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
    });
  });

  it("parses the strict version-1 shape and normalizes config defaults", () => {
    const parsed = parseCustomCodeWrite({
      contentAr: defaultCustomCodeLocalizedContent("ar"),
      contentEn: defaultCustomCodeLocalizedContent("en"),
      config: { version: 1 }
    });

    expect(parsed.config).toEqual(defaultCustomCodeConfig());
    expect(
      customCodeLocalizedContentSchema.safeParse({
        ...defaultCustomCodeLocalizedContent("en"),
        version: 2
      }).success
    ).toBe(false);
    expect(
      customCodeConfigSchema.safeParse({ ...defaultCustomCodeConfig(), arbitrary: true }).success
    ).toBe(false);
  });

  it("uses Unicode characters rather than UTF-16 code units for the 160-character frame title", () => {
    expect(
      customCodeLocalizedContentSchema.safeParse({
        version: 1,
        html: "",
        frameTitle: "😀".repeat(160)
      }).success
    ).toBe(true);
    expect(
      customCodeLocalizedContentSchema.safeParse({
        version: 1,
        html: "",
        frameTitle: "😀".repeat(161)
      }).success
    ).toBe(false);
  });

  it.each([
    ["contained", 160, 320, 800],
    ["contained", 240, 480, 1200],
    ["full_bleed", 320, 640, 1600],
    ["full_bleed", 480, 800, 2000],
    ["full_bleed", 480, 1200, 2400]
  ] as const)(
    "accepts approved frame values %#",
    (layout, minHeight, fallbackHeight, maxHeight) => {
      expect(
        customCodeConfigSchema.safeParse({
          ...defaultCustomCodeConfig(),
          frame: { layout, minHeight, fallbackHeight, maxHeight }
        }).success
      ).toBe(true);
    }
  );

  it("rejects invalid frame enums and height ordering", () => {
    expect(
      customCodeConfigSchema.safeParse({
        ...defaultCustomCodeConfig(),
        frame: { layout: "wide", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
      }).success
    ).toBe(false);
    expect(
      customCodeConfigSchema.safeParse({
        ...defaultCustomCodeConfig(),
        frame: {
          layout: "contained",
          minHeight: 480,
          fallbackHeight: 320,
          maxHeight: 800
        }
      }).success
    ).toBe(false);
  });
});

describe("custom-code public contracts", () => {
  it("accepts only source-free Page metadata", () => {
    expect(
      customCodePublicContentSchema.parse({ version: 1, frameTitle: "Custom content" })
    ).toEqual({ version: 1, frameTitle: "Custom content" });
    expect(
      customCodePublicConfigSchema.parse({
        version: 1,
        frame: defaultCustomCodeConfig().frame,
        instanceToken
      })
    ).toEqual({ version: 1, frame: defaultCustomCodeConfig().frame, instanceToken });

    expect(
      customCodePublicContentSchema.safeParse({
        version: 1,
        frameTitle: "Custom content",
        html: "<p>leak</p>"
      }).success
    ).toBe(false);
    expect(
      customCodePublicConfigSchema.safeParse({
        version: 1,
        frame: defaultCustomCodeConfig().frame,
        instanceToken,
        javascript: "alert(1)"
      }).success
    ).toBe(false);
  });

  it("accepts one requested-locale source envelope and rejects extra locale data", () => {
    const source = {
      version: 1 as const,
      pageWidgetId,
      language: "ar" as const,
      html: "<p>مرحبًا</p>",
      css: "p { color: #71509c; }",
      javascript: "console.log('ready')",
      javascriptEnabled: true,
      frameTitle: "محتوى مخصص",
      frame: defaultCustomCodeConfig().frame
    };

    expect(publicCustomCodeSourceSchema.parse(source)).toEqual(source);
    expect(
      publicCustomCodeSourceSchema.safeParse({ ...source, contentEn: { html: "leak" } }).success
    ).toBe(false);
    expect(publicCustomCodeSourceSchema.safeParse({ ...source, language: "fr" }).success).toBe(
      false
    );
  });
});

describe("custom-code UTF-8 source limits", () => {
  it.each([
    ["ASCII", "a".repeat(CUSTOM_CODE_FIELD_MAX_BYTES)],
    ["Arabic", "م".repeat(CUSTOM_CODE_FIELD_MAX_BYTES / 2)],
    ["emoji", "😀".repeat(CUSTOM_CODE_FIELD_MAX_BYTES / 4)]
  ])("accepts exactly 64 KiB of %s HTML", (_label, html) => {
    const input = validWrite();
    input.contentAr.html = html;

    expect(new TextEncoder().encode(html)).toHaveLength(CUSTOM_CODE_FIELD_MAX_BYTES);
    expect(parseSafely(input).success).toBe(true);
  });

  it("rejects 64 KiB plus one byte at the exact localized field path", () => {
    const input = validWrite();
    input.contentAr.html = "a".repeat(CUSTOM_CODE_FIELD_MAX_BYTES + 1);

    expect(issuePaths(parseSafely(input))).toContain("contentAr.html");
  });

  it("accepts the exact 256 KiB combined boundary", () => {
    const input = validWrite();
    input.contentAr.html = "a".repeat(CUSTOM_CODE_FIELD_MAX_BYTES);
    input.contentEn.html = "b".repeat(CUSTOM_CODE_FIELD_MAX_BYTES);
    input.config.css = "c".repeat(CUSTOM_CODE_FIELD_MAX_BYTES);
    input.config.javascript = "d".repeat(CUSTOM_CODE_FIELD_MAX_BYTES);

    expect(parseCustomCodeWrite(input)).toEqual(input);
  });

  it("reports both the individual and defensive combined limit after one extra byte", () => {
    const input = validWrite();
    input.contentAr.html = "a".repeat(CUSTOM_CODE_FIELD_MAX_BYTES + 1);
    input.contentEn.html = "b".repeat(CUSTOM_CODE_FIELD_MAX_BYTES);
    input.config.css = "c".repeat(CUSTOM_CODE_FIELD_MAX_BYTES);
    input.config.javascript = "d".repeat(CUSTOM_CODE_FIELD_MAX_BYTES);

    expect(issuePaths(parseSafely(input))).toEqual(
      expect.arrayContaining(["contentAr.html", "source"])
    );
  });
});
