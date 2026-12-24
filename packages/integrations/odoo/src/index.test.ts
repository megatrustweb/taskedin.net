import { describe, expect, it, vi } from "vitest";
import {
  createSimulatedOdooService,
  isOdooErrorCode,
  mapServiceRequestToOdooFields,
  odooSubmissionReference,
  type OdooSyncPayload
} from "./index.ts";

const payload: OdooSyncPayload = {
  targetObject: "crm_lead",
  mapping: { phoneField: "phone", includeCompany: true, includeCity: true, includeCountry: true },
  submission: {
    id: "submission-one",
    idempotencyKey: "reference-one",
    fullName: "اسم تجريبي",
    email: "test@example.invalid",
    phone: "+123456789",
    companyName: "مجموعة تجريبية",
    city: "القاهرة",
    country: "EG",
    message: "Pricing quote — Plan\nTeam size — 15\n• وحدة ١\nطلب عرض سعر",
    requestTypeLabel: "طلب عرض سعر"
  }
};

describe("lead fields", () => {
  it("uses only lead fields and preserves bilingual multiline snapshots", () => {
    expect(mapServiceRequestToOdooFields(payload)).toEqual({
      type: "lead",
      name: "طلب عرض سعر",
      contact_name: "اسم تجريبي",
      email_from: "test@example.invalid",
      partner_name: "مجموعة تجريبية",
      phone: "+123456789",
      city: "القاهرة",
      description:
        payload.submission.message +
        "\nCountry: EG\nSource: Taskedin Marketing Website\nTaskedin reference: " +
        odooSubmissionReference(payload.submission.id)
    });
  });

  it("honours the mapping and does not forward arbitrary properties or attachments", () => {
    const submission = { ...payload.submission, attachmentUrls: ["private"], foo: "private" };
    expect(
      mapServiceRequestToOdooFields({
        ...payload,
        submission,
        mapping: {
          phoneField: "mobile",
          includeCompany: false,
          includeCity: false,
          includeCountry: false
        }
      })
    ).toEqual({
      type: "lead",
      name: "طلب عرض سعر",
      contact_name: "اسم تجريبي",
      email_from: "test@example.invalid",
      mobile: "+123456789",
      description:
        payload.submission.message +
        "\nSource: Taskedin Marketing Website\nTaskedin reference: " +
        odooSubmissionReference(payload.submission.id)
    });
  });

  it("omits empty optionals without losing the title", () => {
    const fields = mapServiceRequestToOdooFields({
      ...payload,
      submission: {
        ...payload.submission,
        requestTypeLabel: null,
        companyName: " ",
        phone: null,
        city: null
      }
    });
    expect(fields?.name).toBe("Taskedin service request");
    expect(fields).not.toHaveProperty("partner_name");
    expect(fields).not.toHaveProperty("phone");
    expect(fields).not.toHaveProperty("city");
  });
});

describe("local simulation", () => {
  it("never calls fetch, stays stable on replay and restart, and isolates distinct keys", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("network forbidden"));
    try {
      const service = createSimulatedOdooService();
      const [first, replay] = await Promise.all([
        service.syncServiceRequest(payload),
        service.syncServiceRequest(payload)
      ]);
      expect(first).toEqual({
        status: "success",
        targetObject: "crm_lead",
        retryable: false,
        externalRecordId: expect.stringMatching(/^SIM-[1-9]\d{0,14}$/)
      });
      expect(replay).toEqual(first);
      expect(await createSimulatedOdooService().syncServiceRequest(payload)).toEqual(first);
      const distinct = await service.syncServiceRequest({
        ...payload,
        submission: { ...payload.submission, idempotencyKey: "reference-two" }
      });
      expect(distinct.externalRecordId).not.toBe(first.externalRecordId);
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("fails closed on unsupported targets and malformed mapping", async () => {
    const service = createSimulatedOdooService();
    expect(
      await service.syncServiceRequest({ ...payload, targetObject: "helpdesk_ticket" })
    ).toMatchObject({
      status: "failed",
      message: "ODOO_UNSUPPORTED_TARGET",
      retryable: false
    });
    const unsafe = {
      ...payload.mapping,
      phoneField: "__proto__"
    } as unknown as OdooSyncPayload["mapping"];
    expect(await service.syncServiceRequest({ ...payload, mapping: unsafe })).toMatchObject({
      status: "failed",
      message: "ODOO_INVALID_PAYLOAD",
      retryable: false
    });
  });

  it("flags an altered payload under a previously accepted key", async () => {
    const service = createSimulatedOdooService();
    expect(await service.syncServiceRequest(payload)).toMatchObject({ status: "success" });
    expect(
      await service.syncServiceRequest({
        ...payload,
        submission: { ...payload.submission, message: "A different service request." }
      })
    ).toMatchObject({
      status: "failed",
      message: "ODOO_CONFLICT",
      retryable: false,
      uncertain: true
    });
  });

  it.each([
    { fullName: "   " },
    { email: "not-a-mailbox" },
    { message: "" },
    { message: "ق".repeat(65_536) },
    { idempotencyKey: "   " },
    { country: "XX" }
  ])("rejects invalid data before simulating an insert %#", async (input) => {
    const service = createSimulatedOdooService(["rate-limited"]);
    expect(
      await service.syncServiceRequest({
        ...payload,
        submission: { ...payload.submission, ...input }
      })
    ).toMatchObject({ message: "ODOO_INVALID_PAYLOAD", retryable: false });
    expect(await service.syncServiceRequest(payload)).toMatchObject({
      message: "ODOO_RATE_LIMITED"
    });
  });

  it("simulates a lost reply and keeps the replay identity, without auto-retrying", async () => {
    const service = createSimulatedOdooService(["lost-reply"]);
    const lost = await service.syncServiceRequest(payload);
    expect(lost).toMatchObject({
      message: "ODOO_OUTCOME_UNKNOWN",
      uncertain: true,
      retryable: false
    });
    expect(isOdooErrorCode(lost.message)).toBe(true);
    expect(isOdooErrorCode("ODOO_token")).toBe(false);
    expect(await service.syncServiceRequest(payload)).toEqual(
      await createSimulatedOdooService().syncServiceRequest(payload)
    );
  });

  it("uses scripted failures without reading modes from visitor fields", async () => {
    const service = createSimulatedOdooService(["rate-limited", "rejected", "expired"]);
    expect(await service.syncServiceRequest(payload)).toMatchObject({
      message: "ODOO_RATE_LIMITED",
      retryable: true,
      retryAfterMs: 30000
    });
    expect(await service.syncServiceRequest(payload)).toMatchObject({
      message: "ODOO_REJECTED",
      retryable: false
    });
    expect(await service.syncServiceRequest(payload)).toMatchObject({ status: "success" });
  });
});
