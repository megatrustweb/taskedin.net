import { BadRequestException, InternalServerErrorException } from "@nestjs/common";
import type { PopupLeadSubmissionInput } from "@taskedin/shared-types-validation";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resolvePopupLeadContext } from "./popup-lead-context.js";
import { PopupLeadSubmissionService } from "./popup-lead-submission.service.js";

vi.mock("./popup-lead-context.js", () => ({ resolvePopupLeadContext: vi.fn() }));

const createdAt = new Date("2026-09-29T12:00:00.000Z");
const input: PopupLeadSubmissionInput = {
  popupCampaignId: "11111111-1111-4111-8111-111111111111",
  campaignPublicRevision: 3,
  pageId: "22222222-2222-4222-8222-222222222222",
  language: "en",
  idempotencyKey: "33333333-3333-4333-8333-333333333333",
  firstName: "Ada",
  lastName: "Lovelace",
  phone: "+20 1012345678",
  email: "ada@example.test",
  companyName: "Analytical Engines",
  role: "Founder"
};
const context = {
  popupCampaignId: input.popupCampaignId,
  pageId: input.pageId,
  campaignNameAr: "حملة",
  campaignNameEn: "Campaign",
  campaignPublicRevision: 3,
  pagePath: "/en/contact",
  language: "EN" as const
};
const row = {
  id: "44444444-4444-4444-8444-444444444444",
  popupCampaignId: input.popupCampaignId,
  status: "NEW",
  createdAt
};

describe("PopupLeadSubmissionService", () => {
  beforeEach(() => {
    vi.mocked(resolvePopupLeadContext).mockReset().mockResolvedValue(context);
  });

  it("returns a pre-existing idempotent receipt before context work", async () => {
    const prisma = {
      popupLeadSubmission: { findUnique: vi.fn().mockResolvedValue(row) },
      $transaction: vi.fn()
    };
    const service = new PopupLeadSubmissionService(prisma as never);

    await expect(service.submit(input)).resolves.toEqual({
      id: row.id,
      status: "NEW",
      createdAt: createdAt.toISOString()
    });
    expect(resolvePopupLeadContext).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("never exposes another campaign's receipt when the same key is reused", async () => {
    const prisma = {
      popupLeadSubmission: { findUnique: vi.fn().mockResolvedValue(row) },
      $transaction: vi.fn()
    };
    const service = new PopupLeadSubmissionService(prisma as never);
    await expect(
      service.submit({ ...input, popupCampaignId: "55555555-5555-4555-8555-555555555555" })
    ).rejects.toMatchObject({
      status: 409,
      response: { code: "POPUP_LEAD_UNAVAILABLE" }
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("rechecks in a transaction and inserts visitor fields with server-owned context", async () => {
    const create = vi.fn().mockResolvedValue(row);
    const transaction = {
      popupLeadSubmission: { findUnique: vi.fn().mockResolvedValue(null), create }
    };
    const prisma = {
      popupLeadSubmission: { findUnique: vi.fn().mockResolvedValue(null) },
      $transaction: vi.fn((work: (client: typeof transaction) => unknown) => work(transaction))
    };
    const service = new PopupLeadSubmissionService(prisma as never);

    await expect(service.submit(input)).resolves.toMatchObject({ id: row.id, status: "NEW" });
    expect(create).toHaveBeenCalledWith({
      data: { ...context, ...input, language: "EN" },
      select: { id: true, status: true, createdAt: true }
    });
  });

  it("recovers a named idempotency uniqueness race without overwriting the first row", async () => {
    let persisted: typeof row | null = null;
    let persistedFirstName: string | null = null;
    let successfulCreates = 0;
    const findUnique = vi.fn(async () => persisted);
    const transaction = {
      popupLeadSubmission: {
        findUnique: vi.fn(async () => persisted),
        create: vi.fn(async ({ data }: { data: PopupLeadSubmissionInput }) => {
          await new Promise((resolve) => setTimeout(resolve, 1));
          if (persisted) {
            throw { code: "P2002", meta: { target: ["idempotencyKey"] } };
          }
          persisted = row;
          persistedFirstName = data.firstName;
          successfulCreates += 1;
          return row;
        })
      }
    };
    const prisma = {
      popupLeadSubmission: { findUnique },
      $transaction: vi.fn((work: (client: typeof transaction) => unknown) => work(transaction))
    };
    const service = new PopupLeadSubmissionService(prisma as never);

    const receipts = await Promise.all([
      service.submit(input),
      service.submit({ ...input, firstName: "Grace" })
    ]);

    expect(receipts).toEqual([
      { id: row.id, status: "NEW", createdAt: createdAt.toISOString() },
      { id: row.id, status: "NEW", createdAt: createdAt.toISOString() }
    ]);
    expect(successfulCreates).toBe(1);
    expect(persistedFirstName).toBe("Ada");
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { idempotencyKey: input.idempotencyKey } })
    );
  });

  it("never creates after unavailable context", async () => {
    vi.mocked(resolvePopupLeadContext).mockRejectedValue(
      new BadRequestException({ code: "POPUP_LEAD_UNAVAILABLE", message: "safe" })
    );
    const create = vi.fn();
    const transaction = {
      popupLeadSubmission: { findUnique: vi.fn().mockResolvedValue(null), create }
    };
    const prisma = {
      popupLeadSubmission: { findUnique: vi.fn().mockResolvedValue(null) },
      $transaction: vi.fn((work: (client: typeof transaction) => unknown) => work(transaction))
    };

    await expect(
      new PopupLeadSubmissionService(prisma as never).submit(input)
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it("sanitizes unexpected database failures without PII or SQL", async () => {
    const prisma = {
      popupLeadSubmission: {
        findUnique: vi
          .fn()
          .mockRejectedValue(new Error("SQL email ada@example.test campaign Campaign"))
      },
      $transaction: vi.fn()
    };

    try {
      await new PopupLeadSubmissionService(prisma as never).submit(input);
      throw new Error("Expected a safe failure.");
    } catch (error) {
      expect(error).toBeInstanceOf(InternalServerErrorException);
      const serialized = JSON.stringify((error as InternalServerErrorException).getResponse());
      expect(serialized).toContain("POPUP_LEAD_FAILED");
      expect(serialized).not.toMatch(/SQL|Ada|ada@example|Campaign|\/en\/contact/);
    }
  });
});
