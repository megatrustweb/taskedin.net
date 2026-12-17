import { describe, expect, it } from "vitest";
import { publicFooterContentSchema } from "@taskedin/shared-types-validation";
import { FooterText, type FooterEditorContext } from "./footer-controls";
import type { FooterDocuments } from "./footer-state";

describe("footer localized text authoring", () => {
  it.each(["ar", "en"] as const)("can add an absent description to the %s document", (language) => {
    const source: FooterDocuments = { ar: { version: 1 }, en: { version: 1 } };
    let next = source;
    const context: FooterEditorContext = {
      documents: source,
      language,
      onLanguageChange: () => {},
      onChange: (value) => {
        next = value;
      },
      navigation: [],
      links: [],
      canReadMedia: false
    };
    const field = FooterText({ context, path: ["brandDescription"], label: "Description" });
    field.props.onChange(language, language === "ar" ? "وصف جديد" : "New description");
    expect(publicFooterContentSchema.safeParse(next[language]).success).toBe(true);
    expect(next[language].brandDescription).toEqual(
      language === "ar" ? { ar: "وصف جديد", en: "" } : { ar: "", en: "New description" }
    );
    expect(next[language === "ar" ? "en" : "ar"]).toBe(source[language === "ar" ? "en" : "ar"]);
  });
});
