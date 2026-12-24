import { readFileSync } from "node:fs";
import postcss from "postcss";
import { describe, expect, it } from "vitest";

const dialogCss = readFileSync(new URL("./promotional-popup.css", import.meta.url), "utf8");
const leadCss = readFileSync(new URL("./promotional-popup-lead.css", import.meta.url), "utf8");
const css = `${dialogCss}\n${leadCss}`;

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
  it("keeps the form stylesheet in the lazy form bundle", () => {
    const form = readFileSync(
      new URL("../components/popup/popup-lead-form.tsx", import.meta.url),
      "utf8"
    );
    expect(form).toContain('import "../../styles/promotional-popup-lead.css"');
    expect(dialogCss).not.toContain("promotional-popup__lead-grid");
    expect(leadCss).toContain("promotional-popup__lead-grid");
  });

  it("keeps compact artwork uncropped and clear of the close control", () => {
    const phone = dialogCss.split("@media (width < 600px)")[1]!.split("@media")[0]!;
    const art = declarationsFor(phone, ".promotional-popup__media img");
    const box = declarationsFor(phone, ".promotional-popup__media");
    const banner = declarationsFor(phone, ".promotional-popup__media[data-wide]");
    expect(box.get("padding-inline")).toBe("64px");
    expect(banner.get("padding-inline")).toBe("16px");
    expect(banner.get("padding-block-start")).toBe("68px");
    expect(declarationsFor(phone, ".promotional-popup__media picture").get("inline-size")).toBe(
      "min(100%, var(--popup-art-width, 100%))"
    );
    expect(art.get("max-block-size")).toBe("clamp(144px, 24svh, 224px)");
    expect(art.get("max-inline-size")).toBe("100%");
    expect(art.get("object-fit")).toBe("contain");
  });

  it("is viewport-safe, direction-safe, responsive at Material 3 widths, and reduced-motion aware", () => {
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
    expect(css).toMatch(/promotional-popup__dialog--contact[\s\S]*max-inline-size/);
    expect(css).toMatch(/promotional-popup__contact-form[\s\S]*min-inline-size:\s*0/);
    expect(css).toMatch(/promotional-popup__content[\s\S]*overflow-y:\s*auto/);
    expect(css).toMatch(/promotional-popup__preview-reopen[\s\S]*min-block-size:\s*44px/);
    expect(css).toMatch(/promotional-popup__preview-closed[\s\S]*place-items:\s*center/);
    expect(css).toContain('promotional-popup[dir="rtl"]');
  });

  it("stacks lead fields by default and uses two columns only in a wide desktop container", () => {
    expect(css).toMatch(
      /promotional-popup__lead-grid[\s\S]*grid-template-columns:\s*minmax\(0, 1fr\)/
    );
    expect(css).toContain("container-type: inline-size");
    expect(css).toMatch(
      /@media \(width >= 1200px\)[\s\S]*@container[^{]*\(min-width:\s*30rem\)[\s\S]*grid-template-columns:\s*repeat\(2, minmax\(0, 1fr\)\)/
    );
  });

  it("uses adaptive dialog, scrim, form, validation, and preview colors", () => {
    expect(css).not.toContain('html[data-public-color-scheme="dark"] .promotional-popup');
    expect(css).not.toContain('html[data-public-color-scheme="system"] .promotional-popup');
    expect(css).toContain("background: var(--color-overlay)");
    expect(css).toContain("background: var(--color-surface-elevated)");
    expect(css).toContain("border-color: var(--color-danger)");
    expect(css).toContain("color: var(--color-on-brand)");
    expect(css).toContain("outline: 3px solid var(--color-focus-ring)");
  });
});
