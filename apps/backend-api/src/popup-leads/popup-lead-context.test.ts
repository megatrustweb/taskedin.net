import { BadRequestException } from "@nestjs/common";
import { describe, expect, it } from "vitest";

import { resolvePopupLeadContext, type PopupLeadContextClient } from "./popup-lead-context.js";

const campaignId = "11111111-1111-4111-8111-111111111111";
const pageId = "22222222-2222-4222-8222-222222222222";
const parentId = "33333333-3333-4333-8333-333333333333";

function input(language: "ar" | "en" = "en") {
  return { popupCampaignId: campaignId, campaignPublicRevision: 4, pageId, language };
}

function campaign(overrides: Record<string, unknown> = {}) {
  return {
    id: campaignId,
    nameAr: "تواصل معنا",
    nameEn: "Contact campaign",
    kind: "CONTACT_FORM",
    status: "ACTIVE",
    targetMode: "ALL_PAGES",
    publicRevision: 4,
    targetPages: [],
    ...overrides
  };
}

function pages(includeParent = true) {
  return [
    ...(includeParent
      ? [{ id: parentId, parentId: null, slugAr: "الحلول", slugEn: "solutions" }]
      : []),
    { id: pageId, parentId, slugAr: "تواصل", slugEn: "contact" }
  ];
}

function client(
  options: {
    campaign?: ReturnType<typeof campaign> | null;
    pages?: ReturnType<typeof pages>;
    defaultLanguage?: "AR" | "EN";
  } = {}
): PopupLeadContextClient {
  return {
    popupCampaign: {
      findUnique: async () => (options.campaign === undefined ? campaign() : options.campaign)
    },
    page: { findMany: async () => options.pages ?? pages() },
    siteSettings: {
      findUnique: async () => ({ defaultLanguage: options.defaultLanguage ?? "AR" })
    }
  } as unknown as PopupLeadContextClient;
}

async function unavailable(promise: Promise<unknown>) {
  try {
    await promise;
    throw new Error("Expected popup context to be unavailable.");
  } catch (error) {
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getResponse()).toEqual({
      code: "POPUP_LEAD_UNAVAILABLE",
      message: "This popup is no longer available. Reload the page and try again."
    });
  }
}

describe("resolvePopupLeadContext", () => {
  it("binds localized names to the requested campaign even with two active forms on one page", async () => {
    const otherId = "55555555-5555-4555-8555-555555555555";
    const database = client();
    const candidates = [
      campaign(),
      campaign({ id: otherId, nameAr: "نموذج ثان", nameEn: "Second contact" })
    ];
    const select = async ({ where }: { where: { id: string } }) =>
      candidates.find((c) => c.id === where.id);
    const context = {
      ...database,
      popupCampaign: { findUnique: select }
    } as unknown as PopupLeadContextClient;
    await expect(
      resolvePopupLeadContext(context, { ...input(), popupCampaignId: otherId })
    ).resolves.toMatchObject({
      popupCampaignId: otherId,
      campaignNameAr: "نموذج ثان",
      campaignNameEn: "Second contact"
    });
  });
  it("returns server-owned snapshots and a canonical secondary-language nested path", async () => {
    await expect(resolvePopupLeadContext(client(), input("en"))).resolves.toEqual({
      popupCampaignId: campaignId,
      pageId,
      campaignNameAr: "تواصل معنا",
      campaignNameEn: "Contact campaign",
      campaignPublicRevision: 4,
      pagePath: "/en/solutions/contact",
      language: "EN"
    });
  });

  it("accepts selected-page scope and omits the prefix for the default language", async () => {
    await expect(
      resolvePopupLeadContext(
        client({
          campaign: campaign({
            targetMode: "SELECTED_PAGES",
            targetPages: [{ pageId }]
          })
        }),
        input("ar")
      )
    ).resolves.toMatchObject({ pagePath: "/الحلول/تواصل", language: "AR" });
  });

  it.each([
    ["missing campaign", null, pages()],
    ["inactive campaign", campaign({ status: "DRAFT" }), pages()],
    ["wrong kind", campaign({ kind: "OFFER" }), pages()],
    ["stale revision", campaign({ publicRevision: 5 }), pages()],
    ["out-of-scope Page", campaign({ targetMode: "SELECTED_PAGES" }), pages()],
    ["unpublished Page", campaign(), pages().filter((page) => page.id !== pageId)],
    ["missing published ancestor", campaign(), pages(false)]
  ])("rejects %s with one safe response", async (_name, candidate, routePages) => {
    await unavailable(
      resolvePopupLeadContext(client({ campaign: candidate, pages: routePages }), input())
    );
  });
});
