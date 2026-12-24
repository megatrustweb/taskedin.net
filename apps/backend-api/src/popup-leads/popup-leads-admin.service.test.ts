import { ConflictException, NotFoundException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { PopupLeadsAdminService } from "./popup-leads-admin.service.js";

const leadId = "22222222-2222-4222-8222-222222222222";
const campaignId = "11111111-1111-4111-8111-111111111111";
const createdAt = new Date("2026-09-29T12:00:00.000Z");

function lead(overrides: Record<string, unknown> = {}) {
  return {
    id: leadId,
    popupCampaignId: campaignId,
    pageId: null,
    campaignNameAr: "حملة",
    campaignNameEn: "Campaign snapshot",
    campaignPublicRevision: 3,
    pagePath: "/en/contact",
    language: "EN",
    firstName: "Ada",
    lastName: "Lovelace",
    phone: "+20 1012345678",
    email: "ada@example.test",
    companyName: "Analytical Engines",
    role: "Founder",
    status: "NEW",
    odooSyncStatus: "SUCCESS",
    repeatCount: 2,
    lastRepeatAt: createdAt,
    _count: { odooLogs: 1 },
    version: 1,
    createdAt,
    updatedAt: createdAt,
    ...overrides
  };
}

function service(prisma: object, audit = { write: vi.fn() }) {
  return { instance: new PopupLeadsAdminService(prisma as never, audit as never), audit };
}

describe("PopupLeadsAdminService search and detail", () => {
  it("builds bounded deterministic six-field search and current campaign options", async () => {
    const count = vi.fn().mockResolvedValue(21);
    const findMany = vi.fn().mockResolvedValue([lead({ popupCampaignId: null })]);
    const campaignOptions = vi
      .fn()
      .mockResolvedValue([{ id: campaignId, nameAr: "حملة", nameEn: "Campaign" }]);
    const prisma = {
      popupLeadSubmission: { count, findMany },
      popupCampaign: { findMany: campaignOptions }
    };

    const result = await service(prisma).instance.search({
      q: "Ada private search",
      status: "NEW",
      popupCampaignId: campaignId,
      page: 3,
      pageSize: 10,
      sort: "updatedAt",
      direction: "asc"
    });

    const expectedWhere = {
      status: "NEW",
      popupCampaignId: campaignId,
      OR: ["firstName", "lastName", "email", "phone", "companyName", "role"].map((field) => ({
        [field]: { contains: "Ada private search", mode: "insensitive" }
      }))
    };
    expect(count).toHaveBeenCalledWith({ where: expectedWhere });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expectedWhere,
        orderBy: [{ updatedAt: "asc" }, { id: "asc" }],
        skip: 20,
        take: 10
      })
    );
    expect(campaignOptions).toHaveBeenCalledWith(
      expect.objectContaining({ where: { kind: "CONTACT_FORM" } })
    );
    expect(result).toMatchObject({
      items: [
        {
          popupCampaignId: null,
          campaignNameEn: "Campaign snapshot",
          repeatCount: 2,
          lastRepeatAt: createdAt,
          odooSyncStatus: "SUCCESS",
          odooSimulation: true
        }
      ],
      pagination: { page: 3, pageSize: 10, totalItems: 21, totalPages: 3 },
      campaignOptions: [{ id: campaignId, nameEn: "Campaign" }]
    });
  });

  it("returns complete snapshot detail and a safe not-found error", async () => {
    const findUnique = vi.fn().mockResolvedValueOnce(lead({ popupCampaignId: null, pageId: null }));
    const found = service({ popupLeadSubmission: { findUnique } }).instance;
    await expect(found.get(leadId)).resolves.toMatchObject({
      firstName: "Ada",
      lastName: "Lovelace",
      email: "ada@example.test",
      phone: "+20 1012345678",
      companyName: "Analytical Engines",
      role: "Founder",
      campaignNameEn: "Campaign snapshot",
      popupCampaignId: null,
      pageId: null
    });

    const missing = service({
      popupLeadSubmission: { findUnique: vi.fn().mockResolvedValue(null) }
    });
    try {
      await missing.instance.get(leadId);
      throw new Error("Expected not found.");
    } catch (error) {
      expect(error).toBeInstanceOf(NotFoundException);
      expect(JSON.stringify((error as NotFoundException).getResponse())).not.toMatch(
        /Ada|ada@example|Analytical|Founder|private search/
      );
    }
  });
});

describe("PopupLeadsAdminService status workflow", () => {
  it("returns a same-status lead unchanged with no update or audit", async () => {
    const current = lead({ status: "IN_PROGRESS", version: 4 });
    const transaction = {
      popupLeadSubmission: {
        findUnique: vi.fn().mockResolvedValue(current),
        updateMany: vi.fn()
      },
      auditLog: { create: vi.fn() }
    };
    const prisma = {
      $transaction: vi.fn((work: (tx: typeof transaction) => unknown) => work(transaction))
    };
    const { instance, audit } = service(prisma);

    await expect(
      instance.updateStatus(leadId, { status: "IN_PROGRESS", expectedVersion: 4 }, "staff-1")
    ).resolves.toEqual({ ...current, _count: undefined, odooSimulation: true });
    expect(transaction.popupLeadSubmission.updateMany).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });

  it.each(["NEW", "IN_PROGRESS", "RESOLVED"] as const)(
    "updates to %s and writes only status/version audit metadata in the transaction",
    async (status) => {
      const current = lead({ status: status === "NEW" ? "IN_PROGRESS" : "NEW", version: 2 });
      const updated = lead({ status, version: 3, popupCampaignId: null, pageId: null });
      const findUnique = vi.fn().mockResolvedValueOnce(current).mockResolvedValueOnce(updated);
      const transaction = {
        popupLeadSubmission: { findUnique, updateMany: vi.fn().mockResolvedValue({ count: 1 }) },
        auditLog: { create: vi.fn() }
      };
      const prisma = {
        $transaction: vi.fn((work: (tx: typeof transaction) => unknown) => work(transaction))
      };
      const { instance, audit } = service(prisma);

      await expect(
        instance.updateStatus(leadId, { status, expectedVersion: 2 }, "staff-1")
      ).resolves.toEqual({ ...updated, _count: undefined, odooSimulation: true });
      expect(transaction.popupLeadSubmission.updateMany).toHaveBeenCalledWith({
        where: { id: leadId, version: 2 },
        data: { status, version: { increment: 1 } }
      });
      expect(audit.write).toHaveBeenCalledWith(
        {
          actorId: "staff-1",
          action: "popup_lead.status_update",
          entityType: "PopupLeadSubmission",
          entityId: leadId,
          metadata: {
            previousStatus: current.status,
            newStatus: status,
            previousVersion: 2,
            newVersion: 3
          }
        },
        transaction
      );
      expect(JSON.stringify(audit.write.mock.calls)).not.toMatch(
        /Ada|Lovelace|ada@example|1012345678|Analytical Engines|Founder/
      );
    }
  );

  it("returns a PII-safe optimistic conflict without auditing", async () => {
    const current = lead({ version: 5 });
    const transaction = {
      popupLeadSubmission: { findUnique: vi.fn().mockResolvedValue(current), updateMany: vi.fn() },
      auditLog: { create: vi.fn() }
    };
    const prisma = {
      $transaction: vi.fn((work: (tx: typeof transaction) => unknown) => work(transaction))
    };
    const { instance, audit } = service(prisma);

    try {
      await instance.updateStatus(leadId, { status: "RESOLVED", expectedVersion: 2 }, "staff-1");
      throw new Error("Expected conflict.");
    } catch (error) {
      expect(error).toBeInstanceOf(ConflictException);
      expect(JSON.stringify((error as ConflictException).getResponse())).not.toMatch(
        /Ada|Lovelace|ada@example|1012345678|Analytical Engines|Founder/
      );
    }
    expect(audit.write).not.toHaveBeenCalled();
  });
});
