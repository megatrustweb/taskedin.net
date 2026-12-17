import { readFileSync } from "node:fs";
import postcss from "postcss";
import { describe, expect, it } from "vitest";

const styles = postcss.parse(readFileSync(new URL("./preview.css", import.meta.url), "utf8"));
const boundary = ".admin-preview-widget-boundary";

function declarations(selector: string) {
  const values = new Map<string, string>();
  styles.walkRules(selector, (rule) => {
    rule.walkDecls(({ prop, value }) => {
      values.set(prop, value);
    });
  });
  return values;
}

describe("visual editor section frames", () => {
  it("paints above opaque and hidden content without covering actions or intercepting clicks", () => {
    const frame = declarations(`${boundary}:is(:hover, :focus-within, .is-selected)::after`);
    const hidden = declarations(`${boundary}__hidden-layer`);
    const actions = declarations(`${boundary}__actions`);
    expect(declarations(`${boundary} > :first-child`).get("isolation")).toBe("isolate");
    expect(frame.get("content")).toBe('""');
    expect(frame.get("position")).toBe("absolute");
    expect(frame.get("inset")).toBe("0");
    expect(frame.get("pointer-events")).toBe("none");
    expect(frame.get("border")).toContain("var(--color-primary)");
    expect(Number(frame.get("z-index"))).toBeGreaterThan(Number(hidden.get("z-index")));
    expect(Number(frame.get("z-index"))).toBeLessThan(Number(actions.get("z-index")));
    expect(declarations(`${boundary}.is-selected::after`).get("border")).toContain(
      "var(--color-primary)"
    );
  });

  it("centers actions according to their own locale when the preview uses another language", () => {
    expect(declarations(`${boundary}__actions`).get("inset-inline-start")).toBe("50%");
    expect(declarations(`${boundary}__actions`).get("transform")).toBe("translateX(-50%)");
    expect(declarations(`${boundary}__actions[dir="rtl"]`).get("transform")).toBe(
      "translateX(50%)"
    );
  });
});
