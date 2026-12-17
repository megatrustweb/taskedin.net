import { ConflictException } from "@nestjs/common";
import {
  defaultPopupLeadFormLabels,
  type PopupCampaignWrite
} from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";

import { PopupsService } from "./popups.service.js";

const popupId = "11111111-1111-4111-8111-111111111111";
const actorId = "22222222-2222-4222-8222-222222222222";
const pageId = "33333333-3333-4333-8333-333333333333";
const mediaId = "44444444-4444-4444-8444-444444444444";

type OfferWrite = Extract<PopupCampaignWrite, { kind: "OFFER" }>;

function write(overrides: Partial<OfferWrite> = {}): OfferWrite {
  return {
    kind: "OFFER",
    nameAr: "حملة",
    nameEn: "Campaign",
    targetMode: "ALL_PAGES",
    targetPageIds: [],
    priority: 2,
    delayMs: 3000,
    contentAr: {
      headline: "عرض",
      description: "وصف",
      benefits: [],
      ctaLabel: "",
      dismissLabel: "لا تظهر",
      closeLabel: "إغلاق",
      imageAlt: "عرض"
    },
    contentEn: {
      headline: "Offer",
      description: "Description",
      benefits: [],
      ctaLabel: "",
      dismissLabel: "Don't show",
      closeLabel: "Close",
      imageAlt: "Offer"
    },
    config: { destination: null, openInNewTab: false, closeOnBackdrop: true, closeOnEscape: true },
    sharedMediaId: mediaId,
    mediaIdAr: null,
    mediaIdEn: null,
    ...overrides
  };
}

function row(overrides: Record<string, unknown> = {}) {
  const input = write();
  return {
    id: popupId,
    ...input,
    targetPageIds: undefined,
    status: "DRAFT",
    publicRevision: 4,
    version: 3,
    activatedAt: null,
    createdAt: new Date("2026-09-01T00:00:00.000Z"),
    updatedAt: new Date("2026-09-02T00:00:00.000Z"),
    targetPages: [],
    ...overrides
  };
}

function harness(overrides: Record<string, unknown> = {}) {
  const current = row(overrides);
  const transaction = {
    $executeRaw: vi.fn().mockResolvedValue(1),
    popupCampaign: {
      findUnique: vi.fn().mockResolvedValue(current),
      findMany: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({
        ...current,
        id: "55555555-5555-4555-8555-555555555555",
        publicRevision: 1,
        version: 1
      }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      deleteMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    popupCampaignTargetPage: {
      deleteMany: vi.fn().mockResolvedValue({ count: 0 }),
      createMany: vi.fn().mockResolvedValue({ count: 1 })
    },
    mediaFile: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: mediaId,
          category: "IMAGE",
          mimeType: "image/webp",
          publicUrl: `/uploads/${mediaId}.webp`,
          deletedAt: null
        }
      ])
    },
    page: { findMany: vi.fn().mockResolvedValue([]) },
    externalLink: { findMany: vi.fn().mockResolvedValue([]) }
  };
  const prisma = {
    popupCampaign: {
      count: vi.fn().mockResolvedValue(1),
      findMany: vi.fn().mockResolvedValue([current]),
      findUnique: vi.fn().mockResolvedValue(current),
      create: vi.fn().mockResolvedValue(current),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      delete: vi.fn().mockResolvedValue(current)
    },
    popupCampaignTargetPage: transaction.popupCampaignTargetPage,
    mediaFile: {
      findMany: vi.fn().mockResolvedValue([
        {
          id: mediaId,
          category: "IMAGE",
          mimeType: "image/webp",
          publicUrl: `/uploads/${mediaId}.webp`,
          deletedAt: null
        }
      ])
    },
    page: { findMany: vi.fn().mockResolvedValue([]) },
    externalLink: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn(async (callback: (client: typeof transaction) => Promise<unknown>) =>
      callback(transaction)
    )
  };
  const audit = { write: vi.fn().mockResolvedValue({ id: "audit" }) };
  const service = new PopupsService(
    prisma as unknown as ConstructorParameters<typeof PopupsService>[0],
    audit as unknown as ConstructorParameters<typeof PopupsService>[1]
  );
  return { audit, current, prisma, service, transaction };
}

describe("PopupsService", () => {
  it("lists filtered, sorted campaigns with bounded pagination", async () => {
    const { prisma, service } = harness();
    const result = await service.list({
      q: "launch",
      status: "ACTIVE",
      targetMode: "ALL_PAGES",
      page: 1,
      pageSize: 20,
      sort: "priority",
      direction: "desc"
    });

    expect(prisma.popupCampaign.count).toHaveBeenCalledWith({
      where: expect.objectContaining({ status: "ACTIVE", targetMode: "ALL_PAGES" })
    });
    expect(prisma.popupCampaign.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ orderBy: [{ priority: "desc" }, { id: "asc" }] })
    );
    expect(result.pagination).toMatchObject({ page: 1, pageSize: 20, totalItems: 1 });
  });

  it("creates a draft and audits only structural metadata", async () => {
    const { audit, prisma, service } = harness();
    await service.create(write(), actorId);

    expect(prisma.popupCampaign.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        status: "DRAFT",
        kind: "OFFER",
        createdById: actorId,
        publicRevision: 1,
        version: 1
      })
    });
    expect(JSON.stringify(audit.write.mock.calls[0]?.[0])).not.toContain("Offer");
  });

  it("replaces selected targets transactionally and increments the public revision", async () => {
    const { service, transaction } = harness();
    await service.update(
      popupId,
      { ...write({ targetMode: "SELECTED_PAGES", targetPageIds: [pageId] }), expectedVersion: 3 },
      actorId
    );

    expect(transaction.popupCampaign.updateMany).toHaveBeenCalledWith({
      where: { id: popupId, version: 3 },
      data: expect.objectContaining({ publicRevision: { increment: 1 }, version: { increment: 1 } })
    });
    expect(transaction.popupCampaignTargetPage.deleteMany).toHaveBeenCalledWith({
      where: { popupCampaignId: popupId }
    });
    expect(transaction.popupCampaignTargetPage.createMany).toHaveBeenCalledWith({
      data: [{ popupCampaignId: popupId, pageId }]
    });
  });

  it("does not increment the public revision for names or priority only", async () => {
    const { service, transaction } = harness({ status: "ACTIVE", activatedAt: new Date() });
    await service.update(
      popupId,
      { ...write({ nameEn: "Internal name", priority: 50 }), expectedVersion: 3 },
      actorId
    );
    const data = transaction.popupCampaign.updateMany.mock.calls[0]?.[0].data;
    expect(data.version).toEqual({ increment: 1 });
    expect(data.publicRevision).toBeUndefined();
    expect(transaction.popupCampaign.findMany).not.toHaveBeenCalled();
  });

  it("allows overlapping active target edits and increments the affected revision", async () => {
    const { audit, service, transaction } = harness({ status: "ACTIVE", activatedAt: new Date() });
    transaction.page.findMany.mockResolvedValue([{ id: pageId }]);
    await service.update(
      popupId,
      { ...write({ targetMode: "SELECTED_PAGES", targetPageIds: [pageId] }), expectedVersion: 3 },
      actorId
    );
    expect(transaction.popupCampaign.findMany).not.toHaveBeenCalled();
    expect(transaction.popupCampaign.updateMany).toHaveBeenCalledWith({
      where: { id: popupId, version: 3 },
      data: expect.objectContaining({ publicRevision: { increment: 1 } })
    });
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "popup.update", entityId: popupId }),
      transaction
    );
  });

  it("advances the dismissal revision on a change from delay to scroll", async () => {
    const { service, transaction } = harness();
    const candidate = write();
    await service.update(
      popupId,
      {
        ...candidate,
        config: { ...candidate.config, trigger: { type: "SCROLL", percent: 90 } },
        expectedVersion: 3
      },
      actorId
    );
    expect(transaction.popupCampaign.updateMany.mock.calls[0]?.[0].data.publicRevision).toEqual({
      increment: 1
    });
  });

  it("duplicates deterministically as a new draft at revision and version 1", async () => {
    const { service, transaction } = harness({
      targetMode: "SELECTED_PAGES",
      targetPages: [{ pageId }]
    });
    await service.duplicate(
      popupId,
      { nameAr: "نسخة", nameEn: "Copy", expectedVersion: 3 },
      actorId
    );

    expect(transaction.popupCampaign.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        nameEn: "Copy",
        kind: "OFFER",
        status: "DRAFT",
        publicRevision: 1,
        version: 1,
        activatedAt: null
      })
    });
    expect(transaction.popupCampaignTargetPage.createMany).toHaveBeenCalled();
  });

  it("sets activatedAt once and retains it on later activation", async () => {
    const first = harness();
    await first.service.activate(popupId, { expectedVersion: 3 }, actorId);
    expect(first.transaction.popupCampaign.updateMany).toHaveBeenLastCalledWith({
      where: { id: popupId, version: 3 },
      data: expect.objectContaining({
        status: "ACTIVE",
        activatedAt: expect.any(Date),
        version: { increment: 1 }
      })
    });

    const activatedAt = new Date("2026-09-10T00:00:00.000Z");
    const later = harness({ status: "ARCHIVED", activatedAt });
    await later.service.activate(popupId, { expectedVersion: 3 }, actorId);
    expect(
      later.transaction.popupCampaign.updateMany.mock.calls.at(-1)?.[0].data.activatedAt
    ).toBeUndefined();
  });

  it("activates only the requested campaign and leaves overlapping campaigns unchanged", async () => {
    const { audit, service, transaction } = harness();

    await service.activate(popupId, { expectedVersion: 3 }, actorId);
    expect(transaction.popupCampaign.findMany).not.toHaveBeenCalled();
    expect(transaction.popupCampaign.updateMany).toHaveBeenCalledTimes(1);
    expect(transaction.popupCampaign.updateMany).toHaveBeenCalledWith({
      where: { id: popupId, version: 3 },
      data: expect.objectContaining({
        activatedAt: expect.any(Date),
        status: "ACTIVE",
        updatedById: actorId,
        version: { increment: 1 }
      })
    });
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "popup.activate", entityId: popupId }),
      transaction
    );
    expect(audit.write).toHaveBeenCalledTimes(1);
  });

  it("reports active overlaps for warnings without mutating or blocking activation", async () => {
    const { service, prisma, transaction } = harness();
    prisma.popupCampaign.findMany.mockResolvedValue([
      { id: "other", nameAr: "نشطة", nameEn: "Active", targetMode: "ALL_PAGES", targetPages: [] }
    ]);
    expect(
      await service.checkTargetConflicts({
        campaignId: popupId,
        targetMode: "ALL_PAGES",
        targetPageIds: []
      })
    ).toEqual({ conflicts: [{ campaignId: "other", nameAr: "نشطة", nameEn: "Active" }] });
    await service.activate(popupId, { expectedVersion: 3 }, actorId);
    expect(transaction.popupCampaign.updateMany).toHaveBeenCalledTimes(1);
  });

  it("rejects kind changes without persistence writes", async () => {
    const { audit, service, transaction } = harness();
    const contact = {
      ...write(),
      kind: "CONTACT_FORM" as const,
      contentAr: contactContent("ar"),
      contentEn: contactContent("en"),
      expectedVersion: 3
    };

    await expect(service.update(popupId, contact, actorId)).rejects.toMatchObject({
      response: expect.objectContaining({ code: "POPUP_KIND_IMMUTABLE" })
    });
    expect(transaction.popupCampaign.updateMany).not.toHaveBeenCalled();
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("fails activation inside the transaction when replacement auditing fails", async () => {
    const { audit, service } = harness();
    audit.write.mockRejectedValueOnce(new Error("audit unavailable"));

    await expect(service.activate(popupId, { expectedVersion: 3 }, actorId)).rejects.toThrow(
      "audit unavailable"
    );
  });

  it("propagates database errors without misclassifying them as overlap warnings", async () => {
    const unrelated = harness();
    const databaseError = new Error("database unavailable");
    unrelated.prisma.$transaction.mockRejectedValueOnce(databaseError);
    await expect(unrelated.service.activate(popupId, { expectedVersion: 3 }, actorId)).rejects.toBe(
      databaseError
    );
  });

  it("deactivates only active campaigns and archives without changing public revision", async () => {
    const active = harness({ status: "ACTIVE", activatedAt: new Date() });
    await active.service.deactivate(popupId, { expectedVersion: 3 }, actorId);
    expect(active.prisma.popupCampaign.updateMany).toHaveBeenCalledWith({
      where: { id: popupId, version: 3 },
      data: { status: "DRAFT", updatedById: actorId, version: { increment: 1 } }
    });

    const draft = harness();
    await expect(
      draft.service.deactivate(popupId, { expectedVersion: 3 }, actorId)
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("increments version and public revision when resetting dismissals", async () => {
    const { prisma, service } = harness();
    await service.resetDismissal(popupId, { expectedVersion: 3 }, actorId);
    expect(prisma.popupCampaign.updateMany).toHaveBeenCalledWith({
      where: { id: popupId, version: 3 },
      data: { publicRevision: { increment: 1 }, updatedById: actorId, version: { increment: 1 } }
    });
  });

  it("deletes archived or never-activated drafts and audits before deletion", async () => {
    const allowed = harness();
    await allowed.service.remove(popupId, 3, actorId);
    expect(allowed.transaction.popupCampaign.deleteMany).toHaveBeenCalledWith({
      where: { id: popupId, version: 3 }
    });
    expect(allowed.audit.write).toHaveBeenCalledWith(
      expect.objectContaining({ action: "popup.delete", entityId: popupId }),
      allowed.transaction
    );
    expect(allowed.audit.write.mock.invocationCallOrder[0]).toBeLessThan(
      allowed.transaction.popupCampaign.deleteMany.mock.invocationCallOrder[0]!
    );

    const historical = harness({ activatedAt: new Date() });
    await expect(historical.service.remove(popupId, 3, actorId)).rejects.toBeInstanceOf(
      ConflictException
    );

    const archived = harness({ status: "ARCHIVED", activatedAt: new Date() });
    await expect(archived.service.remove(popupId, 3, actorId)).resolves.toEqual({
      deleted: true,
      id: popupId
    });

    const active = harness({ status: "ACTIVE", activatedAt: new Date() });
    await expect(active.service.remove(popupId, 3, actorId)).rejects.toBeInstanceOf(
      ConflictException
    );
  });
});

function contactContent(language: "ar" | "en") {
  const prefix = language === "ar" ? "حقل" : "Field";
  return {
    headline: `${prefix} headline`,
    description: `${prefix} description`,
    dismissLabel: `${prefix} dismiss`,
    closeLabel: `${prefix} close`,
    imageAlt: `${prefix} image`,
    formLabels: defaultPopupLeadFormLabels(language)
  };
}
