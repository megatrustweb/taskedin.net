import { readFileSync } from "node:fs";

import postcss, { type Declaration } from "postcss";
import { describe, expect, it } from "vitest";

function declarations(file: URL, selector: string) {
  const result = new Map<string, string>();
  postcss.parse(readFileSync(file, "utf8")).walkRules((rule) => {
    if (rule.parent?.type === "atrule") return;
    if (rule.selector.replace(/\s+/g, " ").trim() !== selector) return;
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, declaration.value);
    });
  });
  return result;
}

describe("localized number direction styles", () => {
  it("isolates shared numeric runs from RTL reordering", () => {
    const style = declarations(
      new URL("../../styles/primitives.css", import.meta.url),
      ".cms-localized-number"
    );

    expect(style.get("direction")).toBe("ltr");
    expect(style.get("unicode-bidi")).toBe("isolate");
    expect(style.get("font-variant-numeric")).toBe("tabular-nums");
  });

  it("rolls one lightweight digit track and disables that transition for reduced motion", () => {
    const digit = declarations(
      new URL("../../styles/primitives.css", import.meta.url),
      ".pricing-price-counter__digit"
    );
    const track = declarations(
      new URL("../../styles/primitives.css", import.meta.url),
      ".pricing-price-counter__digit::before"
    );
    const sharedCss = readFileSync(new URL("../../styles/primitives.css", import.meta.url), "utf8");

    expect(digit.get("block-size")).toBe("1em");
    expect(digit.get("overflow")).toBe("hidden");
    expect(track.get("content")).toBe("attr(data-pricing-digit-track)");
    expect(track.get("transform")).toBe("translate3d(0, calc(var(--pricing-digit) * -1em), 0)");
    expect(track.get("transition")).toContain("transform 440ms");
    expect(sharedCss).toContain(
      '.site-shell[data-motion-profile="off"] .pricing-price-counter__digit::before'
    );
    expect(sharedCss).toMatch(
      /@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.pricing-price-counter__digit::before[\s\S]*?transition: none/u
    );
    expect(sharedCss).not.toContain("@keyframes pricing-price-counter-enter");
  });
});
