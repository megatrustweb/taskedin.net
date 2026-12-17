import { readFileSync } from "node:fs";

import postcss, { type Declaration } from "postcss";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("../../styles/primitives.css", import.meta.url), "utf8");
const root = postcss.parse(css);

function declarations(selector: string) {
  const result = new Map<string, string>();
  root.walkRules((rule) => {
    if (rule.parent?.type === "atrule") return;
    if (rule.selector.replace(/\s+/g, " ").trim() !== selector) return;
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
    });
  });
  return result;
}

function declarationsAtMedia(query: string, selector: string) {
  const result = new Map<string, string>();
  root.walkAtRules("media", (rule) => {
    if (rule.params !== query) return;
    rule.walkRules((child) => {
      if (child.selector.replace(/\s+/g, " ").trim() !== selector) return;
      child.walkDecls((declaration: Declaration) => {
        result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
      });
    });
  });
  return result;
}

describe("CmsLink primary letter swap motion", () => {
  it("uses one clipped 3D whole-label stage with Taskedin motion timing", () => {
    const label = declarations(".cms-link__letter-swap");
    const face = declarations(".cms-link__letter-face");
    const front = declarations(".cms-link__letter-face--front");
    const back = declarations(".cms-link__letter-face--back");

    expect(label.get("direction")).toBe("inherit");
    expect(label.get("display")).toBe("inline-grid");
    expect(label.get("--cms-link-letter-blur")).toBe("4px");
    expect(label.get("overflow")).toBe("hidden");
    expect(label.get("perspective")).toBe("6em");
    expect(face.has("transition-delay")).toBe(false);
    expect(face.get("transition-duration")).toBe("var(--motion-duration)");
    expect(face.get("transition-property")).toBe("filter, opacity, transform");
    expect(front.get("filter")).toBe("blur(0)");
    expect(front.get("opacity")).toBe("1");
    expect(back.get("filter")).toBe("blur(var(--cms-link-letter-blur))");
    expect(back.get("opacity")).toBe("0");
  });

  it("swaps both faces on hover or keyboard focus and stays static for reduced motion", () => {
    const interactiveQuery = "(prefers-reduced-motion: no-preference)";
    const front = declarationsAtMedia(
      interactiveQuery,
      ':is(a, button[aria-haspopup="dialog"]).cms-link--primary:is(:hover, :focus-visible) .cms-link__letter-face--front'
    );
    const back = declarationsAtMedia(
      interactiveQuery,
      ':is(a, button[aria-haspopup="dialog"]).cms-link--primary:is(:hover, :focus-visible) .cms-link__letter-face--back'
    );
    const reduced = declarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".cms-link__letter-face"
    );
    const reducedFront = declarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".cms-link__letter-face--front"
    );
    const reducedBack = declarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".cms-link__letter-face--back"
    );
    const motionOff = declarations('.site-shell[data-motion-profile="off"] .cms-link__letter-face');
    const motionOffFront = declarations(
      '.site-shell[data-motion-profile="off"] .cms-link__letter-face--front'
    );
    const motionOffBack = declarations(
      '.site-shell[data-motion-profile="off"] .cms-link__letter-face--back'
    );

    expect(front.get("transform")).toBe("translateY(-100%) rotateX(90deg)");
    expect(front.get("filter")).toBe("blur(var(--cms-link-letter-blur))");
    expect(front.get("opacity")).toBe("0");
    expect(back.get("transform")).toBe("translateY(0) rotateX(0deg)");
    expect(back.get("filter")).toBe("blur(0)");
    expect(back.get("opacity")).toBe("1");
    expect(reduced.get("transition")).toBe("none");
    expect(reducedFront.get("filter")).toBe("blur(0)");
    expect(reducedFront.get("opacity")).toBe("1");
    expect(reducedBack.get("filter")).toBe("blur(var(--cms-link-letter-blur))");
    expect(reducedBack.get("opacity")).toBe("0");
    expect(motionOff.get("transition")).toBe("none");
    expect(motionOffFront.get("filter")).toBe("blur(0)");
    expect(motionOffFront.get("opacity")).toBe("1");
    expect(motionOffBack.get("filter")).toBe("blur(var(--cms-link-letter-blur))");
    expect(motionOffBack.get("opacity")).toBe("0");
  });
});
