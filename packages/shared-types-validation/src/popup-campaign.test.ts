import { describe, expect, it } from "vitest";

import * as popupContracts from "./popup-campaign.ts";
import { defaultPopupLeadFormLabels, type PopupLeadFormLabels } from "./popup-lead.ts";
import { defaultServiceRequestFormLabels } from "./phase-4b.ts";
import {
  popupCampaignConfigSchema,
  popupCampaignLocalizedContentSchema,
  popupCampaignPersistedWriteSchema,
  popupCampaignWriteSchema,
  popupCtaDestinationSchema,
  parsePersistedPopupContactLocalizedContent,
  publicPopupCampaignSchema,
  type PopupContactLocalizedContent,
  type PopupCampaignWrite,
  type PopupOfferLocalizedContent
} from "./popup-campaign.ts";

const mediaId = "550e8400-e29b-41d4-a716-446655440000";

describe("popup event timing", () => {
  it("keeps legacy delay semantics and accepts bounded scroll events", () => {
    expect(popupCampaignConfigSchema.parse({})).not.toHaveProperty("trigger");
    for (const trigger of [
      { type: "DELAY" },
      { type: "SCROLL", percent: 1 },
      { type: "SCROLL", percent: 100 }
    ]) {
      expect(popupCampaignConfigSchema.parse({ trigger }).trigger).toEqual(trigger);
    }
  });
  it.each([
    { type: "SCROLL", percent: 0 },
    { type: "SCROLL", percent: 101 },
    { type: "SCROLL", percent: 50.3 },
    { type: "SCROLL" },
    { type: "DELAY", percent: 50 },
    { type: "CUSTOM", code: "unsafe" }
  ])("rejects invalid trigger %o", (trigger) => {
    expect(popupCampaignConfigSchema.safeParse({ trigger }).success).toBe(false);
  });
});

type OfferWrite = Extract<PopupCampaignWrite, { kind: "OFFER" }>;
type ContactWrite = Extract<PopupCampaignWrite, { kind: "CONTACT_FORM" }>;

function content(prefix: string, benefitCount = 2): PopupOfferLocalizedContent {
  return {
    headline: `${prefix} <highlight>offer</highlight>`,
    description: `**${prefix} description** with [details](/features).`,
    benefits: Array.from({ length: benefitCount }, (_, index) => ({
      id: `benefit-${index + 1}`,
      text: `${prefix} benefit ${index + 1}`
    })),
    ctaLabel: "Subscribe now",
    dismissLabel: "Don't show again",
    closeLabel: "Close promotion",
    imageAlt: `${prefix} promotion`
  };
}

function validWrite(): OfferWrite {
  return {
    kind: "OFFER",
    nameAr: "عرض اليوم الوطني",
    nameEn: "National Day offer",
    targetMode: "ALL_PAGES" as const,
    targetPageIds: [],
    priority: 0,
    delayMs: 3000,
    contentAr: content("Arabic"),
    contentEn: content("English"),
    config: {
      destination: { kind: "page" as const, pageId: "page-home" },
      openInNewTab: false,
      closeOnBackdrop: true,
      closeOnEscape: true
    },
    sharedMediaId: mediaId,
    mediaIdAr: null,
    mediaIdEn: null
  };
}

function contactLabels(prefix: string): PopupLeadFormLabels {
  return Object.fromEntries(
    Object.entries(defaultPopupLeadFormLabels("en")).map(([key, value]) => [
      key,
      key === "version" ? value : `${prefix} ${value}`
    ])
  ) as PopupLeadFormLabels;
}

function contactWrite(): ContactWrite {
  const common: Omit<PopupContactLocalizedContent, "formLabels"> = {
    headline: "Contact <highlight>Taskedin</highlight>",
    description: "Send a safe request.",
    dismissLabel: "Don't show again",
    closeLabel: "Close contact form",
    imageAlt: "Contact illustration"
  };
  return {
    ...validWrite(),
    kind: "CONTACT_FORM" as const,
    contentAr: { ...common, formLabels: contactLabels("Arabic") },
    contentEn: { ...common, formLabels: contactLabels("English") },
    config: {
      destination: null,
      openInNewTab: false,
      closeOnBackdrop: true as const,
      closeOnEscape: true as const
    }
  };
}

describe("popup campaign authoring contracts", () => {
  it("defaults legacy authoring payloads to the offer variant", () => {
    const legacy: Partial<OfferWrite> = { ...validWrite() };
    delete legacy.kind;

    expect(popupCampaignWriteSchema.parse(legacy).kind).toBe("OFFER");
  });

  it("accepts a complete bilingual contact-form variant", () => {
    const parsed = popupCampaignWriteSchema.parse(contactWrite());

    expect(parsed.kind).toBe("CONTACT_FORM");
    if (parsed.kind !== "CONTACT_FORM") throw new Error("Expected contact-form campaign.");
    expect(parsed.contentAr.formLabels.version).toBe(1);
    expect(Object.keys(parsed.contentAr.formLabels)).toHaveLength(20);
    expect(parsed.contentAr.formLabels).not.toHaveProperty("requestType");
  });

  it("removes the retired popup service-request aliases", () => {
    expect(popupContracts).not.toHaveProperty("defaultPopupContactFormLabels");
    expect(popupContracts).not.toHaveProperty("popupContactFormLabelsSchema");
  });

  it("normalizes exact persisted legacy labels by locale without accepting them as new writes", () => {
    const legacy = contactWrite();
    legacy.contentAr.formLabels = defaultServiceRequestFormLabels("ar") as never;
    legacy.contentEn.formLabels = defaultServiceRequestFormLabels("en") as never;

    expect(popupCampaignWriteSchema.safeParse(legacy).success).toBe(false);
    const parsed = popupCampaignPersistedWriteSchema.parse(legacy);
    if (parsed.kind !== "CONTACT_FORM") throw new Error("Expected contact-form campaign.");
    expect(parsed.contentAr.formLabels).toMatchObject({
      version: 1,
      firstName: "الاسم الأول",
      phone: "رقم الهاتف",
      submit: "إرسال الطلب"
    });
    expect(parsed.contentEn.formLabels).toMatchObject({
      version: 1,
      firstName: "First name",
      phone: "Phone Number",
      submit: "Send Request"
    });
  });

  it("rejects mixed legacy/current labels outside the exact persisted adapter", () => {
    const current = contactWrite().contentEn;
    const mixed = {
      ...current,
      formLabels: { ...current.formLabels, requestType: "Request type" }
    };
    expect(() => parsePersistedPopupContactLocalizedContent(mixed, "en")).toThrow();
    expect(
      popupCampaignWriteSchema.safeParse({
        ...contactWrite(),
        contentEn: mixed
      }).success
    ).toBe(false);
    expect(() =>
      popupCampaignPersistedWriteSchema.safeParse({
        ...contactWrite(),
        contentEn: mixed
      })
    ).not.toThrow();
    expect(
      popupCampaignPersistedWriteSchema.safeParse({
        ...contactWrite(),
        contentEn: mixed
      }).success
    ).toBe(false);
  });

  it("rejects fields from the other popup variant", () => {
    const contact = contactWrite();
    expect(
      popupCampaignWriteSchema.safeParse({
        ...contact,
        contentEn: { ...contact.contentEn, benefits: [] }
      }).success
    ).toBe(false);
    expect(
      popupCampaignWriteSchema.safeParse({
        ...contact,
        config: { ...contact.config, destination: { kind: "page", pageId: "page-home" } }
      }).success
    ).toBe(false);
    const offer = validWrite();
    expect(
      popupCampaignWriteSchema.safeParse({
        ...offer,
        contentEn: { ...offer.contentEn, formLabels: contactLabels("English") }
      }).success
    ).toBe(false);
  });

  it("requires every contact label and rejects raw HTML", () => {
    const missing = contactWrite();
    const labels = { ...missing.contentAr.formLabels } as unknown as Record<string, unknown>;
    delete labels.firstName;
    expect(
      popupCampaignWriteSchema.safeParse({
        ...missing,
        contentAr: { ...missing.contentAr, formLabels: labels }
      }).success
    ).toBe(false);
    expect(
      popupCampaignWriteSchema.safeParse({
        ...contactWrite(),
        contentEn: {
          ...contactWrite().contentEn,
          formLabels: { ...contactWrite().contentEn.formLabels, submit: "<b>Send</b>" }
        }
      }).success
    ).toBe(false);
  });

  it.each([
    { delayMs: 0, priority: 0, benefits: 0 },
    { delayMs: 60_000, priority: 1000, benefits: 8 }
  ])("accepts boundary values %#", ({ benefits, delayMs, priority }) => {
    const input = validWrite();
    input.delayMs = delayMs;
    input.priority = priority;
    input.contentAr = content("Arabic", benefits);
    input.contentEn = content("English", benefits);

    expect(popupCampaignWriteSchema.parse(input)).toMatchObject({ delayMs, priority });
  });

  it.each([
    { kind: "page", pageId: "page-home" },
    { kind: "external", externalLinkKey: "subscription" },
    { kind: "url", url: "/pricing?plan=business" },
    { kind: "url", url: "#plans" },
    { kind: "url", url: "https://example.com/subscribe" }
  ])("accepts one safe destination %#", (destination) => {
    expect(popupCtaDestinationSchema.safeParse(destination).success).toBe(true);
  });

  it("defaults shared behavior and supports an absent CTA", () => {
    expect(
      popupCampaignConfigSchema.parse({
        destination: null
      })
    ).toEqual({
      destination: null,
      openInNewTab: false,
      closeOnBackdrop: true,
      closeOnEscape: true
    });

    const input = validWrite();
    input.config.destination = null;
    input.contentAr.ctaLabel = "";
    input.contentEn.ctaLabel = "";
    expect(popupCampaignWriteSchema.safeParse(input).success).toBe(true);
  });

  it("rejects unsafe or conflicting destinations", () => {
    expect(
      popupCtaDestinationSchema.safeParse({ kind: "url", url: "javascript:alert(1)" }).success
    ).toBe(false);
    expect(
      popupCtaDestinationSchema.safeParse({
        kind: "page",
        pageId: "page-home",
        externalLinkKey: "subscription"
      }).success
    ).toBe(false);
  });

  it.each([
    "<script>alert(1)</script>",
    "Broken <highlight>offer",
    "Broken </highlight>offer",
    "Nested <highlight>one <highlight>two</highlight></highlight>",
    "Empty <highlight></highlight>"
  ])("rejects unsafe or malformed managed headline markup: %s", (headline) => {
    expect(
      popupCampaignLocalizedContentSchema.safeParse({ ...content("Offer"), headline }).success
    ).toBe(false);
  });

  it("rejects raw HTML and unsafe formatted-text links", () => {
    expect(
      popupCampaignLocalizedContentSchema.safeParse({
        ...content("Offer"),
        description: "<strong>Unsafe</strong>"
      }).success
    ).toBe(false);
    expect(
      popupCampaignLocalizedContentSchema.safeParse({
        ...content("Offer"),
        description: "Read [this](javascript:alert(1))"
      }).success
    ).toBe(false);
  });

  it("rejects more than eight benefits and duplicate benefit identifiers", () => {
    expect(popupCampaignLocalizedContentSchema.safeParse(content("Offer", 9)).success).toBe(false);
    const duplicate = content("Offer");
    duplicate.benefits[1]!.id = duplicate.benefits[0]!.id;
    expect(popupCampaignLocalizedContentSchema.safeParse(duplicate).success).toBe(false);
  });

  it("requires synchronized benefit identities and order between locales", () => {
    const mismatched = validWrite();
    mismatched.contentEn.benefits.reverse();
    expect(popupCampaignWriteSchema.safeParse(mismatched).success).toBe(false);
  });

  it("keeps CTA labels consistent with the destination", () => {
    const missingLabel = validWrite();
    missingLabel.contentEn.ctaLabel = "";
    expect(popupCampaignWriteSchema.safeParse(missingLabel).success).toBe(false);

    const strayLabel = validWrite();
    strayLabel.config.destination = null;
    expect(popupCampaignWriteSchema.safeParse(strayLabel).success).toBe(false);
  });

  it("requires alt text only for locales that resolve an image", () => {
    const missingAlt = validWrite();
    missingAlt.contentAr.imageAlt = "";
    expect(popupCampaignWriteSchema.safeParse(missingAlt).success).toBe(false);

    const noMedia = validWrite();
    noMedia.sharedMediaId = null;
    noMedia.contentAr.imageAlt = "";
    noMedia.contentEn.imageAlt = "";
    expect(popupCampaignWriteSchema.safeParse(noMedia).success).toBe(true);
  });

  it("rejects invalid targeting, unknown keys, and values outside bounds", () => {
    expect(
      popupCampaignWriteSchema.safeParse({
        ...validWrite(),
        targetPageIds: ["page-home"]
      }).success
    ).toBe(false);
    expect(popupCampaignWriteSchema.safeParse({ ...validWrite(), delayMs: 60_001 }).success).toBe(
      false
    );
    expect(popupCampaignWriteSchema.safeParse({ ...validWrite(), priority: -1 }).success).toBe(
      false
    );
    expect(
      popupCampaignWriteSchema.safeParse({ ...validWrite(), arbitraryCss: "body{}" }).success
    ).toBe(false);
  });
});

describe("public popup campaign contract", () => {
  function publicCampaign() {
    return {
      kind: "OFFER" as const,
      id: "campaign-1",
      publicRevision: 2,
      delayMs: 3000,
      content: content("Localized"),
      cta: {
        href: "/pricing",
        openInNewTab: false
      },
      media: {
        id: mediaId,
        url: "/uploads/promotion.webp",
        mimeType: "image/webp",
        width: 1200,
        height: 900,
        altText: "Localized promotion",
        variants: []
      }
    };
  }

  it("accepts a strict requested-locale-only projection", () => {
    expect(publicPopupCampaignSchema.parse(publicCampaign())).toEqual(publicCampaign());
  });

  it("accepts only validated responsive image variants", () => {
    const responsive = {
      ...publicCampaign(),
      media: {
        ...publicCampaign().media,
        variants: [
          {
            url: "/uploads/promotion-384.webp",
            mimeType: "image/webp" as const,
            width: 384,
            height: 288
          }
        ]
      }
    };

    expect(publicPopupCampaignSchema.parse(responsive).media.variants).toEqual(
      responsive.media.variants
    );
    expect(
      publicPopupCampaignSchema.safeParse({
        ...responsive,
        media: {
          ...responsive.media,
          variants: [{ ...responsive.media.variants[0], url: "javascript:alert(1)" }]
        }
      }).success
    ).toBe(false);
  });

  it("accepts a strict contact lead projection without request types or retired fields", () => {
    const contact = contactWrite();
    const projected = {
      ...publicCampaign(),
      kind: "CONTACT_FORM" as const,
      content: contact.contentEn,
      cta: null,
      media: { ...publicCampaign().media, altText: contact.contentEn.imageAlt }
    };

    expect(publicPopupCampaignSchema.parse(projected)).toEqual(projected);
    expect(
      publicPopupCampaignSchema.safeParse({
        ...projected,
        requestTypes: []
      }).success
    ).toBe(false);
    expect(
      publicPopupCampaignSchema.safeParse({
        ...projected,
        content: {
          ...projected.content,
          formLabels: { ...projected.content.formLabels, requestType: "Sales" }
        }
      }).success
    ).toBe(false);
  });

  it("rejects authoring fields, unsafe links, incomplete dimensions, and missing alt text", () => {
    expect(
      publicPopupCampaignSchema.safeParse({ ...publicCampaign(), nameEn: "Internal name" }).success
    ).toBe(false);
    expect(
      publicPopupCampaignSchema.safeParse({
        ...publicCampaign(),
        cta: { href: "data:text/html,bad", openInNewTab: false }
      }).success
    ).toBe(false);
    const incompleteMedia = publicCampaign();
    delete (incompleteMedia.media as { height?: number }).height;
    expect(publicPopupCampaignSchema.safeParse(incompleteMedia).success).toBe(false);
    const emptyAlt = publicCampaign();
    emptyAlt.media.altText = "";
    expect(publicPopupCampaignSchema.safeParse(emptyAlt).success).toBe(false);
  });
});
