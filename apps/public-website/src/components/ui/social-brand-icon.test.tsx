import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { isSocialBrand, SocialBrandIcon, type SocialBrand } from "./social-brand-icon";

describe("SocialBrandIcon", () => {
  it.each<SocialBrand>(["linkedin", "instagram", "tiktok", "facebook"])(
    "renders the %s brand mark as a presentation-only current-color SVG",
    (brand) => {
      const markup = renderToStaticMarkup(<SocialBrandIcon brand={brand} />);

      expect(markup).toContain(`data-social-brand="${brand}"`);
      expect(markup).toContain('aria-hidden="true"');
      expect(markup).toContain('viewBox="0 0 24 24"');
      expect(markup).toMatch(/<path d="[^"]+"><\/path>/);
      expect(markup).not.toContain("<title>");
    }
  );

  it("recognizes only the locally supported social brands", () => {
    expect(isSocialBrand("linkedin")).toBe(true);
    expect(isSocialBrand("instagram")).toBe(true);
    expect(isSocialBrand("tiktok")).toBe(true);
    expect(isSocialBrand("facebook")).toBe(true);
    expect(isSocialBrand("unknown-network")).toBe(false);
  });
});
