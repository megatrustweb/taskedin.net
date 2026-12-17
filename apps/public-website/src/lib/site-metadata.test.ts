import { describe, expect, it } from "vitest";
import manifest from "../app/manifest";
import {
  TASKEDIN_FAVICON_PATH,
  TASKEDIN_SITE_NAME,
  rootMetadata,
  rootViewport,
  taskedinSiteName
} from "./site-metadata";

describe("public site metadata", () => {
  it("uses the approved bilingual browser identity", () => {
    expect(rootMetadata.title).toEqual(
      expect.objectContaining({
        default: TASKEDIN_SITE_NAME,
        template: `%s | ${TASKEDIN_SITE_NAME}`
      })
    );
    expect(rootMetadata.icons).toEqual(
      expect.objectContaining({ shortcut: [TASKEDIN_FAVICON_PATH] })
    );
    expect(rootMetadata.manifest).toBe("/manifest.webmanifest");
    expect(rootViewport.colorScheme).toBe("light dark");
    expect(rootViewport.themeColor).toEqual([
      { color: "#f8fafc", media: "(prefers-color-scheme: light)" },
      { color: "#121017", media: "(prefers-color-scheme: dark)" }
    ]);
  });

  it("keeps a true Arabic name when incomplete seed branding is received", () => {
    expect(taskedinSiteName({ brandNameAr: "Taskedin", brandNameEn: "Taskedin" })).toBe(
      TASKEDIN_SITE_NAME
    );
  });

  it("exposes the same identity through the web app manifest", () => {
    expect(manifest()).toEqual(
      expect.objectContaining({
        icons: [
          expect.objectContaining({
            sizes: "100x96",
            src: TASKEDIN_FAVICON_PATH,
            type: "image/png"
          })
        ],
        name: TASKEDIN_SITE_NAME,
        short_name: "Taskedin",
        background_color: "#f8fafc",
        theme_color: "#71509c"
      })
    );
  });
});
