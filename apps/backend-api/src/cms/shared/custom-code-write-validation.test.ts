import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";

import { validateCustomCodeWrite } from "./custom-code-write-validation.js";

function draft(overrides: Record<string, unknown> = {}) {
  return {
    contentAr: { version: 1, html: "", frameTitle: "" },
    contentEn: { version: 1, html: "", frameTitle: "" },
    config: {
      version: 1,
      css: "",
      javascript: "",
      frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
    },
    ...overrides
  };
}

describe("validateCustomCodeWrite", () => {
  it("accepts blank drafts, applies safe defaults, and preserves original valid source", () => {
    const result = validateCustomCodeWrite(
      draft({
        contentAr: { version: 1, html: '<section class="x">مرحبًا</section>', frameTitle: "" },
        contentEn: { version: 1, html: '<section class="x">Hello</section>', frameTitle: "" },
        config: {
          version: 1,
          css: ".x { color: rebeccapurple; }",
          javascript: "document.body.dataset.ready = 'yes';",
          frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
        }
      })
    );

    expect(result.contentAr.html).toBe('<section class="x">مرحبًا</section>');
    expect(result.contentEn.html).toBe('<section class="x">Hello</section>');
    expect(result.config).toMatchObject({
      css: ".x { color: rebeccapurple; }",
      javascript: "document.body.dataset.ready = 'yes';",
      javascriptEnabled: false
    });
  });

  it("accepts a fully blank bilingual draft before publication", () => {
    expect(() => validateCustomCodeWrite(draft())).not.toThrow();
  });

  it("enables stored JavaScript only when the author explicitly opts in", () => {
    const disabled = validateCustomCodeWrite(draft());
    const enabled = validateCustomCodeWrite(
      draft({
        config: {
          version: 1,
          css: "",
          javascript: "document.body.dataset.ready = 'yes';",
          javascriptEnabled: true,
          frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
        }
      })
    );

    expect(disabled.config.javascriptEnabled).toBe(false);
    expect(enabled.config.javascriptEnabled).toBe(true);
    expect(enabled.config.javascript).toBe("document.body.dataset.ready = 'yes';");
  });

  it.each([
    [
      "HTML policy",
      draft({
        contentAr: {
          version: 1,
          html: "<script>secret-source-marker()</script>",
          frameTitle: "مخصص"
        }
      })
    ],
    [
      "CSS policy",
      draft({
        config: {
          version: 1,
          css: "@import url(https://secret-source-marker.example/style.css);",
          javascript: "",
          javascriptEnabled: false,
          frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
        }
      })
    ],
    [
      "UTF-8 byte limit",
      draft({
        contentEn: { version: 1, html: "🙂".repeat(16_385), frameTitle: "Custom" }
      })
    ]
  ])("returns a safe structured 400 for rejected %s input", (_label, value) => {
    try {
      validateCustomCodeWrite(value);
      throw new Error("Expected validation to fail.");
    } catch (error) {
      expect(error).toBeInstanceOf(BadRequestException);
      const response = (error as BadRequestException).getResponse();
      expect(response).toMatchObject({
        code: "CUSTOM_CODE_VALIDATION_FAILED",
        message: "Custom code contains invalid or unsafe fields.",
        issues: expect.any(Array)
      });
      const serialized = JSON.stringify(response);
      expect(serialized).not.toContain("secret-source-marker");
      expect(serialized).not.toContain("🙂");
    }
  });
});
