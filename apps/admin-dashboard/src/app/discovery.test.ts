import { describe, expect, it } from "vitest";
import robots from "./robots";
import sitemap from "./sitemap";
describe("staff-only search discovery", () => {
  it("publishes neither dashboard routes nor sitemap references", () => {
    expect(robots()).toEqual({ rules: { userAgent: "*", disallow: "/" } });
    expect(sitemap()).toEqual([]);
  });
});
