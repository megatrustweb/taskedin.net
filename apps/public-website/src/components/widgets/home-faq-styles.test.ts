import { readStylesheet } from "../../styles/read-stylesheet";

import postcss, { type Declaration } from "postcss";
import { describe, expect, it } from "vitest";

const css = readStylesheet(new URL("../../styles/home-figma.css", import.meta.url));
const root = postcss.parse(css);

function declarations(selector: string) {
  const result = new Map<string, string>();
  root.walkRules(selector, (rule) => {
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
    });
  });
  return result;
}

describe("Home FAQ reference card styling", () => {
  it("uses the Figma-inspired section surface and logical-start orb", () => {
    const section = declarations(".home-section.home-section--faq_accordion--default");
    const orb = declarations(".home-section.home-section--faq_accordion--default::before");
    const legacyDecoration = declarations(
      ".home-section.home-section--faq_accordion--default > .background-decoration"
    );

    expect(section.get("background")).toBe("var(--color-section)");
    expect(section.get("overflow")).toBe("hidden");
    expect(orb.get("background")).toBe("var(--color-surface-soft)");
    expect(orb.get("block-size")).toBe("clamp(300px, 33.333vw, 480px)");
    expect(orb.get("border-radius")).toBe("50%");
    expect(orb.get("inset-block-start")).toBe("clamp(-240px, -16.667vw, -150px)");
    expect(orb.get("inset-inline-start")).toBe("clamp(-240px, -16.667vw, -150px)");
    expect(legacyDecoration.get("display")).toBe("none");
  });

  it("uses the approved compact border, radius, and elevation tokens", () => {
    const section = declarations(".home-faq");
    const item = declarations(".home-faq .home-faq__item");
    const question = declarations(".home-faq .home-faq__question");
    const answer = declarations('.home-faq .home-faq__answer[data-faq-answer-state="expanded"]');

    expect(section.get("--home-faq-card-border")).toBe("var(--color-line)");
    expect(section.get("--home-faq-card-radius")).toBe("8px");
    expect(section.get("--home-faq-card-shadow")).toBe("var(--shadow-card)");
    expect(item.get("overflow")).toBe("visible");
    expect(question.get("border")).toBe("1px solid var(--home-faq-card-border)");
    expect(question.get("border-start-start-radius")).toBe("var(--home-faq-card-radius)");
    expect(question.get("border-start-end-radius")).toBe("var(--home-faq-card-radius)");
    expect(question.get("border-end-start-radius")).toBe("var(--home-faq-card-radius)");
    expect(question.get("border-end-end-radius")).toBe("var(--home-faq-card-radius)");
    expect(question.get("box-shadow")).toBe("var(--home-faq-card-shadow)");
    expect(question.get("min-block-size")).toBe("55px");
    expect(question.get("overflow")).toBe("hidden");
    expect(answer.get("border")).toBe("1px solid var(--home-faq-card-border)");
    expect(answer.get("box-shadow")).toBe("var(--home-faq-card-shadow)");
  });

  it("keeps the reading-direction accent and compact internal spacing", () => {
    const question = declarations(".home-faq .home-faq__question");
    const accent = declarations(".home-faq .home-faq__question::before");
    const answer = declarations(".home-faq .home-faq__answer-inner");
    const answerSurface = declarations(".home-faq .home-faq__answer");
    const columns = declarations(":where(.home-section) .home-faq__list--two-columns");

    expect(question.get("padding-block")).toBe("8px");
    expect(question.get("padding-inline")).toBe("39px 16px");
    expect(accent.get("inset-inline-start")).toBe("16px");
    expect(answer.get("padding")).toBe("8px 16px 10px");
    expect(answerSurface.get("border-start-start-radius")).toBe("var(--home-faq-card-radius)");
    expect(answerSurface.get("border-start-end-radius")).toBe("var(--home-faq-card-radius)");
    expect(answerSurface.get("border-end-start-radius")).toBe("var(--home-faq-card-radius)");
    expect(answerSurface.get("border-end-end-radius")).toBe("var(--home-faq-card-radius)");
    expect(answerSurface.get("overflow")).toBe("hidden");
    expect(columns.get("column-gap")).toBe("28px");
  });
});
