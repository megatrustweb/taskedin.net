import {
  defaultPopupLeadFormLabels,
  defaultServiceRequestFormLabels,
  publicPopupCampaignSchema
} from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";

import { PublicPopupService } from "./public-popup.service.js";

const pageId = "11111111-1111-4111-8111-111111111111";
const popupId = "22222222-2222-4222-8222-222222222222";
const sharedMediaId = "33333333-3333-4333-8333-333333333333";
const enMediaId = "44444444-4444-4444-8444-444444444444";

function media(id: string) {
  return {
    id,
    publicUrl: `/uploads/${id}.webp`,
    mimeType: "image/webp",
    width: 1200,
    height: 900,
    altTextAr: "",
    altTextEn: "",
    metadata: null,
    deletedAt: null,
    category: "IMAGE"
  };
}

function campaign(overrides: Record<string, unknown> = {}) {
  return {
    id: popupId,
    kind: "OFFER",
    publicRevision: 3,
    delayMs: 3000,
    priority: 10,
    updatedAt: new Date("2026-09-20T00:00:00.000Z"),
    contentAr: {
      headline: "عرض",
      description: "وصف",
      benefits: [],
      ctaLabel: "اشترك",
      dismissLabel: "لا تظهر",
      closeLabel: "إغلاق",
      imageAlt: "صورة العرض"
    },
    contentEn: {
      headline: "Offer",
      description: "Description",
      benefits: [],
      ctaLabel: "Subscribe",
      dismissLabel: "Don't show",
      closeLabel: "Close",
      imageAlt: "Offer image"
    },
    config: {
      destination: { kind: "url", url: "/pricing" },
      openInNewTab: false,
      closeOnBackdrop: true,
      closeOnEscape: true
    },
    sharedMediaId,
    mediaIdAr: null,
    mediaIdEn: null,
    sharedMedia: media(sharedMediaId),
    mediaAr: null,
    mediaEn: null,
    ...overrides
  };
}

function contactCampaign(overrides: Record<string, unknown> = {}) {
  const common = {
    headline: "Contact Taskedin",
    description: "Send a request.",
    dismissLabel: "Don't show",
    closeLabel: "Close",
    imageAlt: "Contact image"
  };
  return campaign({
    kind: "CONTACT_FORM",
    contentAr: { ...common, formLabels: defaultPopupLeadFormLabels("ar") },
    contentEn: { ...common, formLabels: defaultPopupLeadFormLabels("en") },
    config: {
      destination: null,
      openInNewTab: false,
      closeOnBackdrop: true,
      closeOnEscape: true
    },
    ...overrides
  });
}

function input(overrides: Record<string, unknown> = {}) {
  return {
    pageId,
    language: "en" as const,
    defaultLanguage: "ar" as const,
    routeCatalogue: [{ id: pageId, parentId: null, slugAr: "الأسعار", slugEn: "pricing" }],
    externalLinks: [{ key: "trial", url: "https://example.com/trial", openInNewTab: true }],
    ...overrides
  };
}

function harness(rows: unknown[] = [campaign()]) {
  const prisma = {
    popupCampaign: { findMany: vi.fn().mockResolvedValue(rows) },
    mediaFile: { findMany: vi.fn().mockResolvedValue([]) }
  };
  return {
    prisma,
    service: new PublicPopupService(
      prisma as unknown as ConstructorParameters<typeof PublicPopupService>[0]
    )
  };
}

describe("PublicPopupService", () => {
  it("loads only the active language's benefit artwork in one query and retains an icon fallback", async () => {
    const source = campaign();
    const rows = [
      campaign({
        contentEn: {
          ...source.contentEn,
          benefits: [
            {
              id: "a",
              text: "Managed",
              iconKey: "cloud",
              iconColor: "#6751af",
              iconMediaId: "public-icon"
            },
            { id: "b", text: "Another", iconMediaId: "public-icon" },
            { id: "c", text: "Unavailable", iconKey: "layers", iconMediaId: "deleted" },
            { id: "d", text: "Small image", iconMediaId: enMediaId }
          ]
        }
      })
    ];
    const { prisma, service } = harness(rows);
    const publicUrl = `/uploads/media/${enMediaId}/icon.webp`;
    const updatedAt = new Date("2026-12-24T00:00:00.123Z");
    prisma.mediaFile.findMany.mockResolvedValue([
      media("public-icon"),
      { ...media("deleted"), deletedAt: new Date() },
      { ...media(enMediaId), publicUrl, updatedAt }
    ]);
    const [offer] = await service.resolveForPage(input());
    expect(prisma.mediaFile.findMany).toHaveBeenCalledOnce();
    expect(prisma.mediaFile.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: { in: ["public-icon", "deleted", enMediaId] }, deletedAt: null }
      })
    );
    const icon = {
      id: enMediaId,
      url: publicUrl,
      mimeType: "image/webp",
      imageRevision: updatedAt.getTime()
    };
    expect(offer?.kind === "OFFER" && offer.benefitImages).toEqual([
      { id: "public-icon", url: "/uploads/public-icon.webp" },
      icon
    ]);
    expect(offer?.kind === "OFFER" && offer.content.benefits[2]?.iconKey).toBe("layers");
    for (const invalid of [
      { mimeType: "image/png" },
      { mimeType: undefined },
      { imageRevision: 0 }
    ]) {
      expect(
        publicPopupCampaignSchema.safeParse({ ...offer, benefitImages: [{ ...icon, ...invalid }] })
          .success
      ).toBe(false);
    }
    await service.resolveForPage(input({ language: "ar" }));
    expect(prisma.mediaFile.findMany).toHaveBeenCalledOnce();
  });
  it("selects the smallest managed icon variant for a fixed 26px slot", async () => {
    const contentEn = {
      ...campaign().contentEn,
      benefits: [{ id: "a", text: "Icon", iconMediaId: enMediaId }]
    };
    const { prisma, service } = harness([campaign({ contentEn })]);
    const variant = { url: "/uploads/small.webp", width: 64, height: 64, mimeType: "image/webp" };
    const variants = [{ ...variant, url: "/uploads/large.webp", width: 640, height: 640 }, variant];
    prisma.mediaFile.findMany.mockResolvedValue([{ ...media(enMediaId), metadata: { variants } }]);
    const [offer] = await service.resolveForPage(input());
    expect(offer?.kind === "OFFER" && offer.benefitImages).toEqual([
      { id: enMediaId, url: media(enMediaId).publicUrl, variant }
    ]);
  });

  it("queries all matching active campaigns in deterministic tie-break order", async () => {
    const { prisma, service } = harness();
    await service.resolveForPage(input());

    expect(prisma.popupCampaign.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          status: "ACTIVE",
          OR: [
            { targetMode: "ALL_PAGES" },
            { targetMode: "SELECTED_PAGES", targetPages: { some: { pageId } } }
          ]
        },
        orderBy: [{ priority: "desc" }, { id: "asc" }]
      })
    );
    expect(prisma.popupCampaign.findMany.mock.calls[0]?.[0]).not.toHaveProperty("take");
  });

  it("returns only localized public-safe fields and shared image fallback", async () => {
    const sharedMedia = {
      ...media(sharedMediaId),
      publicUrl: `/uploads/media/${sharedMediaId}.webp`,
      updatedAt: new Date("2026-12-24T00:00:00.123Z")
    };
    const [result] = await harness([campaign({ sharedMedia })]).service.resolveForPage(input());
    expect(result).toEqual({
      id: popupId,
      kind: "OFFER",
      publicRevision: 3,
      delayMs: 3000,
      content: campaign().contentEn,
      cta: { href: "/pricing", openInNewTab: false },
      media: {
        id: sharedMediaId,
        url: sharedMedia.publicUrl,
        imageRevision: sharedMedia.updatedAt.getTime(),
        mimeType: "image/webp",
        width: 1200,
        height: 900,
        altText: "Offer image",
        variants: []
      }
    });
    expect(result).not.toHaveProperty("priority");
    expect(result).not.toHaveProperty("config");
    expect(JSON.stringify(result)).not.toContain("storageKey");
  });

  it("projects only validated responsive image variants", async () => {
    const responsive = campaign({
      sharedMedia: {
        ...media(sharedMediaId),
        metadata: {
          variants: [
            {
              url: "/uploads/offer-384.webp",
              mimeType: "image/webp",
              width: 384,
              height: 288
            },
            {
              url: "javascript:alert(1)",
              mimeType: "image/webp",
              width: 768,
              height: 576
            }
          ]
        }
      }
    });

    const [result] = await harness([responsive]).service.resolveForPage(input());

    expect(result?.media.variants).toEqual([
      {
        url: "/uploads/offer-384.webp",
        mimeType: "image/webp",
        width: 384,
        height: 288
      }
    ]);
  });

  it("uses the locale image override", async () => {
    const [result] = await harness([
      campaign({ mediaIdEn: enMediaId, mediaEn: media(enMediaId) })
    ]).service.resolveForPage(input());
    expect(result?.media.id).toBe(enMediaId);
  });

  it("falls back to the shared image when the locale override is not publicly usable", async () => {
    const [result] = await harness([
      campaign({
        mediaIdEn: enMediaId,
        mediaEn: { ...media(enMediaId), publicUrl: "javascript:alert(1)" }
      })
    ]).service.resolveForPage(input());

    expect(result?.media.id).toBe(sharedMediaId);
  });

  it.each([
    [{ kind: "page", pageId }, "/en/pricing"],
    [{ kind: "external", externalLinkKey: "trial" }, "https://example.com/trial"],
    [{ kind: "url", url: "/pricing" }, "/pricing"]
  ])("resolves %o destinations", async (destination, href) => {
    const [result] = await harness([
      campaign({
        config: { destination, openInNewTab: true, closeOnBackdrop: true, closeOnEscape: true }
      })
    ]).service.resolveForPage(input());
    expect(result?.cta).toEqual({ href, openInNewTab: true });
  });

  it.each([
    { kind: "external", externalLinkKey: "missing" },
    { kind: "url", url: "javascript:alert(1)" }
  ])("omits only an unavailable or unsafe CTA destination: %o", async (destination) => {
    const [result] = await harness([
      campaign({
        config: { destination, openInNewTab: true, closeOnBackdrop: true, closeOnEscape: true }
      })
    ]).service.resolveForPage(input());

    expect(result).toMatchObject({
      id: popupId,
      content: { headline: "Offer", ctaLabel: "" },
      cta: null
    });
  });

  it("fails closed when the single active campaign is malformed", async () => {
    const [result] = await harness([
      campaign({ contentEn: { broken: true } })
    ]).service.resolveForPage(input());
    expect(result).toBeUndefined();
  });

  it("returns an empty list for nonmatching, draft, or archived query results", async () => {
    expect(await harness([]).service.resolveForPage(input())).toEqual([]);
  });

  it("preserves ordered matches on both sides of an invalid trigger", async () => {
    const { service } = harness([
      campaign({ config: { trigger: { type: "SCROLL", percent: 50 } } }),
      campaign({ id: "broken", config: { trigger: { type: "SCROLL", percent: 0 } } }),
      contactCampaign({ id: "contact", config: { trigger: { type: "DELAY" } } })
    ]);
    const result = await service.resolveForPage(input({ language: "ar" }));
    expect(result).toMatchObject([
      { id: popupId, trigger: { type: "SCROLL", percent: 50 }, content: { headline: "عرض" } },
      { id: "contact", trigger: { type: "DELAY" }, kind: "CONTACT_FORM" }
    ]);
  });

  it("returns an empty list on deadline even when the database is still pending", async () => {
    vi.useFakeTimers();
    try {
      const { service, prisma } = harness();
      prisma.popupCampaign.findMany.mockReturnValue(new Promise(() => {}));
      const pending = service.resolveForPage(input());
      await vi.advanceTimersByTimeAsync(500);
      await expect(pending).resolves.toEqual([]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("projects a strict contact lead form without request types, retired fields, or a CTA", async () => {
    const { prisma, service } = harness([contactCampaign()]);

    const [result] = await service.resolveForPage(input());

    expect(result).toMatchObject({
      id: popupId,
      kind: "CONTACT_FORM",
      cta: null,
      content: { formLabels: { version: 1, firstName: "First name" } }
    });
    expect(prisma).not.toHaveProperty("requestType");
    expect(result).not.toHaveProperty("config");
    expect(result).not.toHaveProperty("requestTypes");
    expect(JSON.stringify(result)).not.toContain("requestType");
  });

  it("normalizes exact legacy persisted contact labels but fails closed on mixed labels", async () => {
    const legacy = contactCampaign({
      contentEn: {
        ...(contactCampaign().contentEn as object),
        formLabels: defaultServiceRequestFormLabels("en")
      }
    });
    const [normalized] = await harness([legacy]).service.resolveForPage(input());
    expect(normalized).toMatchObject({
      kind: "CONTACT_FORM",
      content: { formLabels: { version: 1, phone: "Phone Number", submit: "Send Request" } }
    });

    const mixed = contactCampaign({
      contentEn: {
        ...(contactCampaign().contentEn as object),
        formLabels: {
          ...defaultPopupLeadFormLabels("en"),
          requestType: "Sales"
        }
      }
    });
    await expect(harness([mixed]).service.resolveForPage(input())).resolves.toEqual([]);
  });

  it("fails closed when persistence resolution throws", async () => {
    const { prisma, service } = harness();
    prisma.popupCampaign.findMany.mockRejectedValue(new Error("database unavailable"));
    await expect(service.resolveForPage(input())).resolves.toEqual([]);
  });
});
