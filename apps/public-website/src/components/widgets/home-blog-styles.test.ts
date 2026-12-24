import { readStylesheet } from "../../styles/read-stylesheet";
import postcss, { type Declaration } from "postcss";
import { describe, expect, it } from "vitest";

const css = readStylesheet(new URL("../../styles/home-figma.css", import.meta.url));
const root = postcss.parse(css);

function declarations(selector: string) {
  const result = new Map<string, string>();
  root.walkRules((rule) => {
    if (rule.parent?.type === "atrule") return;
    if (rule.selector.replace(/\s+/g, " ").trim() !== selector.replace(/\s+/g, " ").trim()) {
      return;
    }
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
    });
  });
  expect(result.size, `Missing ${selector}`).toBeGreaterThan(0);
  return result;
}

describe("Home Blog visual contract", () => {
  it("uses the managed Surface/Default token for the section", () => {
    expect(
      declarations('.home-section--blog_listing--default[data-background="none"]').get("background")
    ).toBe("var(--color-section)");
  });

  it("uses adaptive semantic colors for cards, metadata, and taxonomy chips", () => {
    expect(declarations(".home-blog__card").get("background")).toBe("var(--color-surface)");
    expect(declarations(".home-blog__meta").get("color")).toBe("var(--color-text-subtle)");
    expect(declarations(".home-blog__body h3, .home-blog__body h3 .cms-link").get("color")).toBe(
      "var(--color-text-primary)"
    );
    expect(declarations(".home-blog__tags li").get("border")).toBe(
      "1px solid var(--color-secondary)"
    );
    expect(declarations(".home-blog__tags li").get("color")).toBe("var(--color-text-primary)");
  });

  it("uses one stable media height and compact card content spacing", () => {
    expect(declarations(".home-blog__media").get("flex")).toBe("0 0 220px");
    expect(declarations(".home-blog__body").get("gap")).toBe("9px");
    expect(declarations(".home-blog__body > .cms-link").get("align-self")).toBe("flex-end");
    expect(declarations(".home-blog__body").get("padding")).toBe("20px 22px 22px");
  });

  it("centers the collection action below the three-card grid", () => {
    expect(declarations(".home-blog > .home-widget__actions").get("justify-content")).toBe(
      "center"
    );
  });
});
