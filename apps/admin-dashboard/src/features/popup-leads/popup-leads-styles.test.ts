import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("popup lead responsive styles", () => {
  const css = readFileSync(new URL("./popup-leads.module.css", import.meta.url), "utf8");

  it("wraps long values, keeps controls touch-friendly, and stacks compact details", () => {
    expect(css).toMatch(/overflow-wrap:\s*anywhere/);
    expect(css).toMatch(/min-height:\s*44px/);
    expect(css).toMatch(/@media\s*\(max-width:\s*599px\)/);
    expect(css).toMatch(/grid-template-columns:\s*1fr/);
  });
});
