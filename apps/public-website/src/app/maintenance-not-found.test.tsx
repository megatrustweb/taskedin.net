import { renderToStaticMarkup } from "react-dom/server";
import { defaultMaintenanceBlock, defaultPublicTheme } from "@taskedin/shared-types-validation";
import { describe, it, expect, vi } from "vitest";
import { PublicNotFoundPage } from "./public-not-found-page";

const { lookup, bootstrap } = vi.hoisted(() => ({ lookup: vi.fn(), bootstrap: vi.fn() }));
vi.mock("next/headers", () => ({ headers: () => new Headers({ "x-taskedin-language": "ar" }) }));
vi.mock("../lib/api-client", () => ({
  getPublicNotFoundPage: lookup,
  getPublicBootstrap: bootstrap
}));

describe("maintenance on missing pages", () => {
  it.each([true, false])(
    "uses the localized notice even if CMS 404 data is missing (%s)",
    async (found) => {
      const response = {
        language: "ar",
        media: [],
        theme: defaultPublicTheme,
        siteSettings: {
          visitorNotice: "maintenance",
          maintenanceBlock: { ...defaultMaintenanceBlock, titleAr: "جاري التحديث" }
        }
      };
      if (found) lookup.mockResolvedValue(response);
      else lookup.mockRejectedValue(new Error("missing"));
      bootstrap.mockResolvedValue(response);
      const html = renderToStaticMarkup(await PublicNotFoundPage());
      expect(html).toContain("جاري التحديث");
      expect(html).not.toContain("404");
      expect(html).not.toContain("We’ll be back soon");
    }
  );
});
