import { readFileSync } from "node:fs";
import postcss from "postcss";
import { describe, expect, it } from "vitest";

function declarationsFor(css: string, selector: string) {
  const declarations = new Map<string, string>();
  postcss.parse(css).walkRules((rule) => {
    const selectors = rule.selector.split(/,\s*\n/).map((value) => value.trim());
    if (!selectors.includes(selector)) return;
    rule.walkDecls((declaration) => {
      declarations.set(declaration.prop, declaration.value);
    });
  });
  return declarations;
}

describe("promotional popup CSS contract", () => {
  it("is viewport-safe, direction-safe, responsive at Material 3 widths, and reduced-motion aware", () => {
    const css = readFileSync(new URL("./promotional-popup.css", import.meta.url), "utf8");
    expect(css).toMatch(/inset-inline|padding-inline|margin-inline|max-inline-size/);
    expect(css).toContain("@media (width < 600px)");
    expect(css).toContain("@media (600px <= width < 840px)");
    expect(css).toContain("@media (width >= 840px)");
    expect(css).toContain("@media (width >= 1200px)");
    expect(css).toContain("@media (width >= 1600px)");
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).not.toMatch(/scaleX\(-1\)|rotateY\(180deg\)/);
    expect(css).not.toMatch(/campaign-color|custom-color/);
  });

  it("uses the adaptive Taskedin brand tokens for popup highlights and actions", () => {
    const css = readFileSync(new URL("./promotional-popup.css", import.meta.url), "utf8");
    const leadButtonHover = declarationsFor(
      css,
      ".promotional-popup__lead-form > button:not(:disabled):is(:hover, :focus-visible)"
    );
    const previewReopenHover = declarationsFor(
      css,
      ".promotional-popup__preview-reopen:is(:hover, :focus-visible)"
    );
    expect(css).toContain("--popup-offer-accent: var(--color-primary)");
    expect(css).toContain("--popup-offer-highlight: var(--color-secondary)");
    expect(css).toMatch(/promotional-popup__copy h2[\s\S]*color: var\(--popup-offer-accent\)/);
    expect(css).toMatch(/cms-managed-text__highlight[\s\S]*color: var\(--popup-offer-highlight\)/);
    expect(css).toMatch(/promotional-popup__benefits > li > svg[\s\S]*var\(--popup-offer-accent\)/);
    expect(css).toMatch(/promotional-popup__cta[\s\S]*background: var\(--popup-offer-accent\)/);
    expect(css).toMatch(/promotional-popup__cta[\s\S]*color: var\(--color-on-brand\)/);
    expect(css).toMatch(
      /promotional-popup__cta:is\(:hover, :focus-visible\)[\s\S]*background: var\(--color-primary-strong\)/
    );
    expect(css).toMatch(
      /promotional-popup__cta:is\(:hover, :focus-visible\)[\s\S]*outline: 3px solid var\(--color-focus-ring\)/
    );
    expect(css).toMatch(
      /promotional-popup__dismiss-choice input[\s\S]*var\(--popup-offer-accent\)/
    );
    expect(css).toMatch(/promotional-popup__cta[\s\S]*font-size: clamp\(18px,/);
    expect(leadButtonHover.get("background")).toBe("var(--color-primary-strong)");
    expect(previewReopenHover.get("background")).toBe("var(--color-primary-strong)");
    expect(css).not.toMatch(/#ff5a14|#3158d4/);
    expect(css).not.toContain("1180px");
    expect(css).not.toContain("1260px");
  });

  it("keeps popup typography compact while preserving readable controls", () => {
    const css = readFileSync(new URL("./promotional-popup.css", import.meta.url), "utf8");
    const title = declarationsFor(css, ".promotional-popup__copy h2");
    const description = declarationsFor(css, ".promotional-popup__description");
    const benefits = declarationsFor(css, ".promotional-popup__benefits > li");
    const leadField = declarationsFor(css, ".promotional-popup__lead-field");
    const leadButton = declarationsFor(css, ".promotional-popup__lead-form > button");
    const dismissChoice = declarationsFor(css, ".promotional-popup__dismiss-choice");

    expect(title.get("font-size")).toBe("clamp(28px, 4.8vw, 36px)");
    expect(description.get("font-size")).toBe("clamp(16px, 2vw, 20px)");
    expect(benefits.get("font-size")).toBe("clamp(15px, 1.8vw, 19px)");
    expect(leadField.get("font-size")).toBe("14px");
    expect(leadButton.get("font-size")).toBe("16px");
    expect(dismissChoice.get("font-size")).toBe("16px");
  });

  it("keeps contact forms scroll-safe and preview reopening centered", () => {
    const css = readFileSync(new URL("./promotional-popup.css", import.meta.url), "utf8");
    expect(css).toMatch(/promotional-popup__dialog--contact[\s\S]*max-inline-size/);
    expect(css).toMatch(/promotional-popup__contact-form[\s\S]*min-inline-size:\s*0/);
    expect(css).toMatch(/promotional-popup__content[\s\S]*overflow-y:\s*auto/);
    expect(css).toMatch(/promotional-popup__preview-reopen[\s\S]*min-block-size:\s*44px/);
    expect(css).toMatch(/promotional-popup__preview-closed[\s\S]*place-items:\s*center/);
    expect(css).toContain('promotional-popup[dir="rtl"]');
  });

  it("stacks lead fields by default and uses two columns only in a wide desktop container", () => {
    const css = readFileSync(new URL("./promotional-popup.css", import.meta.url), "utf8");
    expect(css).toMatch(
      /promotional-popup__lead-grid[\s\S]*grid-template-columns:\s*minmax\(0, 1fr\)/
    );
    expect(css).toContain("container-type: inline-size");
    expect(css).toMatch(
      /@media \(width >= 1200px\)[\s\S]*@container[^{]*\(min-width:\s*30rem\)[\s\S]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/
    );
  });

  it("uses adaptive dialog, scrim, form, validation, and preview colors", () => {
    const css = readFileSync(new URL("./promotional-popup.css", import.meta.url), "utf8");
    expect(css).not.toContain('html[data-public-color-scheme="dark"] .promotional-popup');
    expect(css).not.toContain('html[data-public-color-scheme="system"] .promotional-popup');
    expect(css).toContain("background: var(--color-overlay)");
    expect(css).toContain("background: var(--color-surface-elevated)");
    expect(css).toContain("border-color: var(--color-danger)");
    expect(css).toContain("color: var(--color-on-brand)");
    expect(css).toContain("outline: 3px solid var(--color-focus-ring)");
  });
});
