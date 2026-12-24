import {
  defaultPopupLeadFormLabels,
  type PopupCampaignWrite
} from "@taskedin/shared-types-validation";
import { describe, expect, it } from "vitest";

import { evaluatePopupReadiness, type PopupReadinessResources } from "./popup-readiness.js";

const pageId = "11111111-1111-4111-8111-111111111111";
const mediaId = "22222222-2222-4222-8222-222222222222";

type OfferWrite = Extract<PopupCampaignWrite, { kind: "OFFER" }>;

function campaign(overrides: Partial<OfferWrite> = {}): OfferWrite {
  return {
    kind: "OFFER",
    nameAr: "حملة",
    nameEn: "Campaign",
    targetMode: "ALL_PAGES",
    targetPageIds: [],
    priority: 10,
    delayMs: 3000,
    contentAr: {
      headline: "عرض <highlight>خاص</highlight>",
      description: "وصف",
      benefits: [{ id: "one", text: "ميزة" }],
      ctaLabel: "اشترك",
      dismissLabel: "لا تظهر مجددًا",
      closeLabel: "إغلاق",
      imageAlt: "صورة العرض"
    },
    contentEn: {
      headline: "A <highlight>special</highlight> offer",
      description: "Description",
      benefits: [{ id: "one", text: "Benefit" }],
      ctaLabel: "Subscribe",
      dismissLabel: "Don't show again",
      closeLabel: "Close",
      imageAlt: "Offer image"
    },
    config: {
      destination: { kind: "page", pageId },
      openInNewTab: false,
      closeOnBackdrop: true,
      closeOnEscape: true
    },
    sharedMediaId: mediaId,
    mediaIdAr: null,
    mediaIdEn: null,
    ...overrides
  };
}

function resources(overrides: Partial<PopupReadinessResources> = {}): PopupReadinessResources {
  return {
    media: new Map([
      [
        mediaId,
        {
          id: mediaId,
          category: "IMAGE",
          mimeType: "image/webp",
          publicUrl: `/uploads/${mediaId}.webp`,
          deletedAt: null
        }
      ]
    ]),
    pages: new Map([
      [
        pageId,
        {
          id: pageId,
          parentId: null,
          purpose: "PRICING",
          slugAr: "الأسعار",
          slugEn: "pricing",
          status: "PUBLISHED"
        }
      ]
    ]),
    externalLinks: new Map(),
    ...overrides
  };
}

describe("popup activation readiness", () => {
  it("checks every selected benefit image before activation in each locale", () => {
    const offer = campaign();
    offer.contentAr.benefits[0]!.iconMediaId = "missing";
    offer.contentEn.benefits[0]!.iconMediaId = mediaId;
    expect(evaluatePopupReadiness(offer, resources())).toMatchObject({
      ready: false,
      issues: [{ path: "contentAr.benefits.0.iconMediaId", code: "POPUP_IMAGE_INVALID" }]
    });
    offer.contentAr.benefits[0]!.iconMediaId = mediaId;
    expect(evaluatePopupReadiness(offer, resources())).toEqual({ ready: true, issues: [] });
  });
  it("accepts synchronized bilingual content, shared image fallback, and a reachable Page CTA", () => {
    expect(evaluatePopupReadiness(campaign(), resources())).toEqual({ ready: true, issues: [] });
  });

  it("accepts contact-form campaigns without a CTA or active request types", () => {
    const common = {
      headline: "Contact Taskedin",
      description: "Send a request.",
      dismissLabel: "Don't show again",
      closeLabel: "Close",
      imageAlt: "Contact"
    };
    const contact: PopupCampaignWrite = {
      ...campaign(),
      kind: "CONTACT_FORM",
      contentAr: { ...common, formLabels: defaultPopupLeadFormLabels("ar") },
      contentEn: { ...common, formLabels: defaultPopupLeadFormLabels("en") },
      config: {
        destination: null,
        openInNewTab: false,
        closeOnBackdrop: true,
        closeOnEscape: true
      }
    };

    expect(evaluatePopupReadiness(contact, resources())).toEqual({ ready: true, issues: [] });
  });

  it("reports field-addressable schema and range issues", () => {
    const invalid = campaign({ delayMs: 60_001 });
    invalid.contentEn.benefits = [{ id: "different", text: "Benefit" }];

    const result = evaluatePopupReadiness(invalid, resources());
    expect(result.ready).toBe(false);
    expect(result.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "delayMs" }),
        expect.objectContaining({ path: "contentEn.benefits" })
      ])
    );
  });

  it.each([
    ["deleted media", { deletedAt: new Date() }],
    ["non-public category", { category: "DOCUMENT" }],
    ["non-image MIME", { mimeType: "application/pdf" }],
    ["missing public URL", { publicUrl: null }],
    ["unsafe public URL", { publicUrl: "javascript:alert(1)" }]
  ])("rejects %s", (_label, mediaOverride) => {
    const result = evaluatePopupReadiness(
      campaign(),
      resources({
        media: new Map([
          [
            mediaId,
            {
              id: mediaId,
              category: "IMAGE",
              mimeType: "image/webp",
              publicUrl: `/uploads/${mediaId}.webp`,
              deletedAt: null,
              ...mediaOverride
            }
          ]
        ])
      })
    );
    expect(result.issues).toEqual(
      expect.arrayContaining([expect.objectContaining({ path: "sharedMediaId" })])
    );
  });

  it("requires each locale to resolve an image", () => {
    const result = evaluatePopupReadiness(
      campaign({ sharedMediaId: null, mediaIdAr: mediaId, mediaIdEn: null }),
      resources()
    );
    expect(result.issues).toContainEqual(expect.objectContaining({ path: "mediaIdEn" }));
  });

  it("requires selected targets to exist but permits draft target Pages", () => {
    const draftTarget = "33333333-3333-4333-8333-333333333333";
    const input = campaign({ targetMode: "SELECTED_PAGES", targetPageIds: [draftTarget] });
    const missing = evaluatePopupReadiness(input, resources());
    expect(missing.issues).toContainEqual(expect.objectContaining({ path: "targetPageIds.0" }));

    const base = resources();
    const available = {
      ...base,
      pages: new Map(base.pages).set(draftTarget, {
        id: draftTarget,
        parentId: null,
        purpose: "STANDARD",
        slugAr: "مسودة",
        slugEn: "draft",
        status: "DRAFT"
      })
    };
    expect(evaluatePopupReadiness(input, available).ready).toBe(true);
  });

  it("rejects unreachable Page CTAs and inactive External Link keys", () => {
    const unpublished = resources({
      pages: new Map([
        [
          pageId,
          {
            id: pageId,
            parentId: null,
            purpose: "PRICING",
            slugAr: "الأسعار",
            slugEn: "pricing",
            status: "DRAFT"
          }
        ]
      ])
    });
    expect(evaluatePopupReadiness(campaign(), unpublished).issues).toContainEqual(
      expect.objectContaining({ path: "config.destination.pageId" })
    );

    const external = campaign({
      config: {
        destination: { kind: "external", externalLinkKey: "trial" },
        openInNewTab: true,
        closeOnBackdrop: true,
        closeOnEscape: true
      }
    });
    expect(
      evaluatePopupReadiness(
        external,
        resources({
          externalLinks: new Map([
            ["trial", { key: "trial", status: "DRAFT", url: "https://example.com" }]
          ])
        })
      ).issues
    ).toContainEqual(expect.objectContaining({ path: "config.destination.externalLinkKey" }));
  });

  it.each([
    ["NOT_FOUND purpose", { purpose: "NOT_FOUND" }],
    ["unsafe Arabic slug", { slugAr: "../pricing" }],
    ["unsafe English slug", { slugEn: "pricing?preview=1" }]
  ])("rejects a Page CTA with %s", (_label, pageOverride) => {
    const base = resources();
    const page = base.pages.get(pageId);
    if (!page) throw new Error("Expected Page readiness fixture.");

    const result = evaluatePopupReadiness(
      campaign(),
      resources({ pages: new Map([[pageId, { ...page, ...pageOverride }]]) })
    );

    expect(result.issues).toContainEqual(
      expect.objectContaining({ path: "config.destination.pageId" })
    );
  });

  it.each(["/pricing", "https://example.com/trial"])(
    "accepts safe direct destination %s",
    (url) => {
      const input = campaign({
        config: {
          destination: { kind: "url", url },
          openInNewTab: false,
          closeOnBackdrop: true,
          closeOnEscape: true
        }
      });
      expect(evaluatePopupReadiness(input, resources()).ready).toBe(true);
    }
  );
});
