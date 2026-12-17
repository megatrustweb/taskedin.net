import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const css = readFileSync(new URL("./color-scheme-transition.css", import.meta.url), "utf8");

describe("public color-scheme transition CSS", () => {
  it("reveals the new root from a 10px circle to the computed farthest radius", () => {
    expect(css).toContain("@keyframes public-theme-reveal");
    expect(css).toMatch(
      /from\s*{[^}]*clip-path:\s*circle\(\s*10px at var\(--public-theme-reveal-x, 50%\) var\(--public-theme-reveal-y, 50%\)\s*\);/s
    );
    expect(css).toMatch(
      /to\s*{[^}]*clip-path:\s*circle\(\s*var\(--public-theme-reveal-radius, 150vmax\) at var\(--public-theme-reveal-x, 50%\)\s*var\(--public-theme-reveal-y, 50%\)\s*\);/s
    );
  });

  it("keeps the old root still and animates the new root above it with approved timing", () => {
    expect(css).toMatch(
      /html\[data-public-theme-transition\]::view-transition-old\(root\)\s*{[^}]*animation:\s*none;[^}]*z-index:\s*0;/s
    );
    expect(css).toMatch(
      /html\[data-public-theme-transition\]::view-transition-new\(root\)\s*{[^}]*animation:\s*public-theme-reveal 550ms cubic-bezier\(0\.22, 1, 0\.36, 1\);[^}]*z-index:\s*1;/s
    );
  });

  it("disables the scoped snapshot animation for reduced motion", () => {
    expect(css).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*{[^}]*html\[data-public-theme-transition\]::view-transition-new\(root\)[^{]*{[^}]*animation:\s*none;/s
    );
    expect(css).not.toMatch(/(^|})\s*::view-transition-(?:old|new)\(root\)/m);
  });
});
