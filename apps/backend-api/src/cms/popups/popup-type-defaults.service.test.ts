import { BadRequestException, ConflictException } from "@nestjs/common";
import { popupCampaignWriteSchema } from "@taskedin/shared-types-validation";
import { describe, expect, it, vi } from "vitest";
import { PopupTypeDefaultsService } from "./popup-type-defaults.service.js";

const content = {
  description: "",
  benefits: [],
  ctaLabel: "",
  dismissLabel: "Dismiss",
  closeLabel: "Close",
  imageAlt: "Image"
};
const defaults = popupCampaignWriteSchema.parse({
  kind: "OFFER",
  nameAr: "عرض",
  nameEn: "Offer",
  config: { trigger: { type: "SCROLL", percent: 80 } },
  contentAr: { ...content, headline: "مرحبًا" },
  contentEn: { ...content, headline: "Welcome" }
});
const actor = "11111111-1111-4111-8111-111111111111";
function setup() {
  const empty = () => ({ findMany: vi.fn().mockResolvedValue([]) });
  const store = {
    ...empty(),
    createMany: vi.fn().mockResolvedValue({ count: 1 }),
    updateMany: vi.fn().mockResolvedValue({ count: 1 })
  };
  const tx = { popupTypeDefaults: store, mediaFile: empty(), page: empty(), externalLink: empty() };
  const db = {
    popupTypeDefaults: store,
    $transaction: vi.fn(async (work: (client: typeof tx) => Promise<unknown>) => work(tx))
  };
  const audit = { write: vi.fn() };
  const service = new PopupTypeDefaultsService(db as never, audit as never);
  return { service, store, tx, audit };
}
describe("fixed popup type defaults", () => {
  it("returns only registered types, protecting callers from malformed snapshots", async () => {
    const { service, store } = setup();
    store.findMany.mockResolvedValue([
      { kind: "OFFER", defaults, version: 2 },
      { kind: "CONTACT_FORM", defaults, version: 1 },
      { kind: "UNKNOWN", defaults, version: 3 }
    ]);
    expect((await service.list()).items).toEqual([
      { kind: "OFFER", defaults, version: 2 },
      { kind: "CONTACT_FORM", defaults: null, version: 1 }
    ]);
  });
  it("saves an independent initial snapshot and audits only structural data in the transaction", async () => {
    const { service, store, tx, audit } = setup();
    expect(
      (await service.list()).items.every((item) => item.defaults === null && item.version === 0)
    ).toBe(true);
    await expect(service.update("OFFER", { defaults, expectedVersion: 0 }, actor)).resolves.toEqual(
      { kind: "OFFER", version: 1, defaults }
    );
    expect(store.createMany).toHaveBeenCalledWith({
      data: [{ kind: "OFFER", defaults }],
      skipDuplicates: true
    });
    expect(audit.write).toHaveBeenCalledWith(
      {
        entityType: "PopupTypeDefaults",
        entityId: "OFFER",
        action: "popup.type_defaults.update",
        actorId: actor,
        metadata: { expectedVersion: 0, version: 1 }
      },
      tx
    );
    expect(store.updateMany).not.toHaveBeenCalled();
  });
  it("rejects a mismatched type, invalid triggers and nonexistent media", async () => {
    const { service, store } = setup();
    await expect(
      service.update("CONTACT_FORM", { defaults, expectedVersion: 0 }, actor)
    ).rejects.toBeInstanceOf(BadRequestException);
    for (const value of [
      { ...defaults, sharedMediaId: actor },
      {
        ...defaults,
        config: { ...defaults.config, trigger: { type: "SCROLL" as const, percent: 200 } }
      }
    ]) {
      await expect(
        service.update("OFFER", { defaults: value, expectedVersion: 0 }, actor)
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(store.createMany).not.toHaveBeenCalled();
  });
  it.each([0, 3])(
    "rejects concurrent writes with expectedVersion %d and no audit",
    async (expectedVersion) => {
      const { service, store, audit } = setup();
      store.createMany.mockResolvedValue({ count: 0 });
      store.updateMany.mockResolvedValue({ count: 0 });
      await expect(
        service.update("OFFER", { expectedVersion, defaults }, actor)
      ).rejects.toBeInstanceOf(ConflictException);
      if (expectedVersion > 0)
        expect(store.updateMany).toHaveBeenCalledWith({
          where: { kind: "OFFER", version: expectedVersion },
          data: { defaults, version: { increment: 1 } }
        });
      expect(audit.write).not.toHaveBeenCalled();
    }
  );
});
