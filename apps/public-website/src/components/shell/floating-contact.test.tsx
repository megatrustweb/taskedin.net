import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  defaultPublicHeaderConfig,
  defaultPublicTheme,
  publicFooterContentSchema
} from "@taskedin/shared-types-validation";
import type { PublicBootstrap, JsonObject } from "../../lib/types";
import { FloatingContact } from "./floating-contact";

function draft(options?: JsonObject): PublicBootstrap {
  const refs = ["linkedin", "facebook", "repeat", "unsafe"].map((key) => ({
    id: key,
    externalLinkKey: key,
    label: { en: key, ar: key }
  }));
  const doc = { version: 1, socialLinks: refs };
  return {
    defaultLanguage: "ar",
    theme: defaultPublicTheme,
    header: defaultPublicHeaderConfig,
    footer: [
      { id: "one", contentAr: doc, contentEn: options ? { ...doc, floatingContact: options } : doc }
    ],
    media: [],
    navigation: [],
    validationIssues: [],
    routeCatalogue: [],
    externalLinks: refs.map(({ id: key }) => ({
      id: key,
      key,
      labelEn: key,
      labelAr: key,
      openInNewTab: true,
      visibleInAr: key !== "facebook",
      visibleInEn: true,
      url:
        key === "unsafe"
          ? "javascript:alert(1)"
          : "https://example.org/" + (key === "repeat" ? "linkedin" : key)
    }))
  };
}
function render(site: PublicBootstrap, language: "en" | "ar" = "en") {
  return renderToStaticMarkup(<FloatingContact site={site} language={language} />);
}
describe("Floating contact", () => {
  it("uses published destinations, respecting locale visibility, duplicates and the footer override", () => {
    const site = draft({ label: "Help desk", order: ["facebook", "unknown", "linkedin"] });
    const html = render(site);
    expect(html).toContain("Help desk");
    expect(html.indexOf("https://example.org/facebook")).toBeLessThan(
      html.indexOf("https://example.org/linkedin")
    );
    expect(html.match(/href=/g)).toHaveLength(2);
    expect(html).not.toContain("javascript:");
    expect(render(site, "ar")).not.toMatch(/Help desk|facebook/);
  });
  it("does not render a disabled or empty trigger", () => {
    expect(render(draft({ enabled: false }))).toBe("");
    expect(render(draft({ hidden: ["facebook", "linkedin", "repeat"] }))).toBe("");
    expect(render({ ...draft(), externalLinks: [] })).toBe("");
  });
  it("edits the menu independently, preserving channel order and native link safety", () => {
    const site = draft({
      items: [
        { id: "linkedin", useDefault: true, label: "News" },
        {
          id: "sales",
          label: "Sales",
          url: "https://example.org/sales",
          openInNewTab: true,
          iconKey: "phone"
        },
        { id: "help", label: "Help", url: "/en/help" },
        { id: "duplicate", label: "Another copy", externalLinkKey: "linkedin" }
      ],
      order: ["sales", "linkedin"]
    });
    const html = render(site);
    expect(html).toContain("lucide-phone");
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('data-contact-brand="linkedin"');
    expect(html.indexOf("Sales")).toBeLessThan(html.indexOf("News"));
    expect(html).not.toMatch(/facebook|Another copy/);
    expect(html.match(/href=/g)).toHaveLength(3);
    expect(
      renderToStaticMarkup(<FloatingContact site={site} language="en" maintenance />)
    ).not.toContain('href="/en/help"');
    expect(render(site, "ar")).not.toContain("Sales");
    expect(render(draft({ items: [] }))).toBe("");
  });
  it("applies managed link language visibility, media fallbacks and social colors to manual channels", () => {
    const html = render(
      draft({
        items: [
          { id: "sales", externalLinkKey: "facebook", iconMediaId: "missing" },
          { id: "updates", url: "https://www.instagram.com/example", label: "Updates" }
        ]
      })
    );
    expect(html).toContain('data-contact-brand="facebook"');
    expect(html).toContain('data-contact-brand="instagram"');
    expect(html).toContain("Updates");
  });
  it.each([
    { url: "https://example.org" },
    { label: "<script>" },
    { order: Array(14).fill("item") },
    { hidden: ["bad id"] },
    { enabled: "false" },
    { items: [{ id: "custom", label: "Bad URL", url: "javascript:alert(1)" }] },
    { items: [{ id: "custom", url: "//example.org", label: "Link" }] },
    { items: [{ id: "bad", useDefault: true, iconKey: "not-in-gallery" }] },
    { items: [{ id: "bad", useDefault: true, iconMediaId: "id", iconKey: "phone" }] },
    { items: [{ id: "bad", useDefault: true, externalLinkKey: "link" }] },
    {
      items: [
        { id: "one", useDefault: true },
        { id: "one", useDefault: true }
      ]
    },
    { items: [{ id: "new", url: "/contact" }] },
    { items: Array.from({ length: 14 }, (_, i) => ({ id: String(i), useDefault: true })) }
  ])("rejects malformed overrides", (floatingContact) => {
    expect(publicFooterContentSchema.safeParse({ version: 1, floatingContact }).success).toBe(
      false
    );
  });
});
