import { describe, expect, it } from "vitest";

import { syncPublicDocumentLanguage } from "./public-document-language.client";

describe("public document language synchronization", () => {
  it("leaves the server-rendered language and direction untouched during hydration", () => {
    syncPublicDocumentLanguage(Object.freeze({ dir: "ltr", lang: "en" }), "en");
    syncPublicDocumentLanguage(Object.freeze({ dir: "rtl", lang: "ar" }), "ar");
  });

  it("updates a persistent document root when client navigation changes locale", () => {
    const root = { dir: "rtl", lang: "ar" };

    syncPublicDocumentLanguage(root, "en");
    expect(root).toEqual({ dir: "ltr", lang: "en" });

    syncPublicDocumentLanguage(root, "ar");
    expect(root).toEqual({ dir: "rtl", lang: "ar" });
  });
});
