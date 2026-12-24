import type { PopupLeadSubmissionInput } from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";

import { PopupLeadSubmissionService } from "./popup-lead-submission.service.js";

const campaignId = "11111111-1111-4111-8111-111111111111";
const pageId = "22222222-2222-4222-8222-222222222222";
const notFoundId = "33333333-3333-4333-8333-333333333333";

const input: PopupLeadSubmissionInput = {
  popupCampaignId: campaignId,
  campaignPublicRevision: 4,
  pageId,
  language: "en",
  idempotencyKey: "44444444-4444-4444-8444-444444444444",
  firstName: "Test",
  lastName: "Visitor",
  phone: "+20 1000000000",
  email: "visitor@example.test",
  companyName: "Example Company",
  role: "Tester"
};

type RoutePage = {
  id: string;
  parentId: string | null;
  purpose: "NOT_FOUND" | "STANDARD";
  slugAr: string;
  slugEn: string;
  status: "PUBLISHED";
};

function notFoundPage(id = pageId): RoutePage {
  return {
    id,
    parentId: null,
    purpose: "NOT_FOUND",
    slugAr: "غير-موجود",
    slugEn: "not-found",
    status: "PUBLISHED"
  };
}

function standardPage(parentId: string): RoutePage {
  return {
    id: pageId,
    parentId,
    purpose: "STANDARD",
    slugAr: "تابع",
    slugEn: "child",
    status: "PUBLISHED"
  };
}

function serviceFor(pages: RoutePage[]) {
  const create = vi.fn().mockResolvedValue({
    id: "55555555-5555-4555-8555-555555555555",
    status: "NEW",
    createdAt: new Date("2026-09-30T00:00:00.000Z")
  });
  const transaction = {
    $queryRaw: vi.fn().mockResolvedValue([{ now: new Date() }]),
    intakeRepeat: { findUnique: vi.fn().mockResolvedValue(null) },
    popupCampaign: {
      findUnique: vi.fn().mockResolvedValue({
        id: campaignId,
        nameAr: "تواصل",
        nameEn: "Contact",
        kind: "CONTACT_FORM",
        status: "ACTIVE",
        targetMode: "ALL_PAGES",
        publicRevision: 4,
        targetPages: []
      })
    },
    page: {
      findMany: vi
        .fn()
        .mockImplementation((query: { where?: { purpose?: { not?: string }; status?: string } }) =>
          pages.filter(
            (page) =>
              page.status === query.where?.status &&
              (!query.where?.purpose?.not || page.purpose !== query.where.purpose.not)
          )
        )
    },
    popupLeadSubmission: { create, findUnique: vi.fn().mockResolvedValue(null) },
    siteSettings: { findUnique: vi.fn().mockResolvedValue({ defaultLanguage: "AR" }) }
  };
  const prisma = {
    popupLeadSubmission: { findUnique: vi.fn().mockResolvedValue(null) },
    $transaction: vi.fn((work: (client: typeof transaction) => unknown) => work(transaction))
  };

  return { create, service: new PopupLeadSubmissionService(prisma as never) };
}

describe("PopupLeadSubmissionService not-found route policy", () => {
  it.each([
    ["the system not-found Page", [notFoundPage()]],
    [
      "a descendant of the system not-found Page",
      [notFoundPage(notFoundId), standardPage(notFoundId)]
    ]
  ])("rejects %s with the safe response and zero inserted leads", async (_name, pages) => {
    const { create, service } = serviceFor(pages);

    await expect(service.submit(input)).rejects.toMatchObject({
      response: {
        code: "POPUP_LEAD_UNAVAILABLE",
        message: "This popup is no longer available. Reload the page and try again."
      }
    });
    expect(create).not.toHaveBeenCalled();
  });
});
