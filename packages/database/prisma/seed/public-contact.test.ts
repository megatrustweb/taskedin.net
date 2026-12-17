import { describe, expect, it } from "vitest";

import {
  buildPublicContactSeed,
  isLegacyContactComposition,
  publicContactWidgetKeys
} from "./public-contact.ts";

describe("public Contact seed", () => {
  it("builds the approved four-section composition with exact media and bilingual content", () => {
    const widgets = buildPublicContactSeed({ "contact-hero": "media_contact" });

    expect(widgets.map((widget) => widget.key)).toEqual(publicContactWidgetKeys);
    expect(widgets[0]?.config).toMatchObject({
      mediaId: "media_contact",
      presentation: { preset: "contactHero" }
    });
    expect(widgets[1]?.config).toMatchObject({
      email: "info@megatrust.net",
      phone: "",
      presentation: { preset: "contactDetails" }
    });
    expect(widgets[2]?.contentEn.cards).toHaveLength(6);
    expect(widgets[2]?.contentAr.cards).toHaveLength(6);
    expect(widgets[2]?.config).toMatchObject({
      attachmentsEnabled: false,
      requestTypeSource: "publicActive",
      presentation: { preset: "contactServiceRequest" }
    });
    expect(widgets[3]?.contentEn.cards).toHaveLength(4);
    expect(widgets[3]?.contentAr.cards).toHaveLength(4);
    expect(JSON.stringify(widgets)).not.toMatch(/\b(?:TBD|CMS|Odoo)\b|نظام المحتوى|سيتم نشر/i);
  });

  it("migrates only the untouched legacy three-widget composition", () => {
    expect(
      isLegacyContactComposition([
        { key: "inner_hero" },
        { key: "contact_info", config: { email: "TBD" } },
        { key: "service_request_form", config: {} }
      ])
    ).toBe(true);
    expect(
      isLegacyContactComposition([
        { key: "inner_hero" },
        { key: "contact_info", config: { presentation: { preset: "contactDetails" } } },
        { key: "service_request_form" }
      ])
    ).toBe(false);
    expect(
      isLegacyContactComposition([
        { key: "inner_hero" },
        { key: "contact_info" },
        { key: "service_request_form" },
        { key: "cards_grid" }
      ])
    ).toBe(false);
  });
});
