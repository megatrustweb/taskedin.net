import { afterEach, describe, expect, it, vi } from "vitest";
import {
  createOdooService,
  mapServiceRequestToOdooFields,
  odooSubmissionReference,
  verifyOdooLead,
  type OdooConnection,
  type OdooSyncPayload,
  type OdooTransport
} from "./index.ts";
import { createSimulationTokenStore } from "./simulation.ts";

const origin = "https://crm.example.invalid";
const database = "fixture";
const payload: OdooSyncPayload = {
  targetObject: "crm_lead",
  mapping: { includeCity: true, includeCompany: true, includeCountry: true, phoneField: "phone" },
  submission: {
    id: "server-identity",
    idempotencyKey: "private-local-key",
    fullName: "Demo User",
    email: "demo@example.invalid",
    phone: "+123456789",
    country: "EG",
    city: "Cairo",
    companyName: "Demo",
    message: "A & B\nأريد مزيداً من المعلومات",
    requestTypeLabel: "Demo request"
  }
};
const fields = mapServiceRequestToOdooFields(payload)!;
const row = {
  id: 75,
  ...fields,
  phone: "+123 456-789",
  description:
    '<p class="lead">' +
    fields.description
      .replace("&", "&amp;")
      .replaceAll("\n", "<br/>")
      .replace("A ", "&#65;&nbsp;") +
    "</p>"
};
function page(data: unknown[], current = 1, total = 1) {
  return Response.json({
    success: true,
    database,
    data,
    pagination: { page: current, page_size: 20, total_pages: total }
  });
}
function fixture(get: (request: Request) => Response | Promise<Response>, createId = 75) {
  const transport = vi.fn<OdooTransport>(async (request) => {
    if (request.method === "GET") return get(request);
    if (request.url.endsWith("/auth/refresh"))
      return Response.json({ token: "fixture-token-two", refresh_token: "fixture-renew-two" });
    return Response.json({ success: true, data: { id: createId } }, { status: 201 });
  });
  const connection: OdooConnection = {
    trustedOrigin: origin,
    database,
    transport,
    tokens: createSimulationTokenStore()
  };
  const create = () => createOdooService(connection).syncServiceRequest(payload);
  const verify = (id?: string | null) => verifyOdooLead(connection, payload, id);
  const methods = () => transport.mock.calls.map(([request]) => request.method);
  return { connection, create, verify, methods, transport };
}
const review = {
  status: "failed",
  uncertain: true,
  retryable: false,
  targetObject: "crm_lead",
  externalRecordId: "75"
};
afterEach(() => vi.useRealTimers());

describe("verified lead creation", () => {
  it("keeps the reference stable and unrelated to personal data or the queued key", () => {
    const marker = odooSubmissionReference(payload.submission.id);
    expect(marker).toMatch(/^TSK-[\da-f]{32}$/);
    expect(odooSubmissionReference("another")).not.toEqual(marker);
    expect(fields.description.endsWith("Taskedin reference: " + marker)).toBe(true);
    expect(fields.description).not.toContain(payload.submission.idempotencyKey);
    expect(fields.description).not.toContain(payload.submission.id);
    expect(
      mapServiceRequestToOdooFields({ ...payload, submission: { ...payload.submission, id: "" } })
    ).toBeUndefined();
  });

  it("checks a second page, HTML text and mapped fields with authenticated GETs", async () => {
    const { create, transport, methods } = fixture((request) =>
      new URL(request.url).searchParams.get("page") === "1"
        ? page([{ id: 76, description: false }], 1, 2)
        : page([row], 2, 2)
    );
    expect(await create()).toEqual({
      targetObject: "crm_lead",
      status: "success",
      retryable: false,
      externalRecordId: "75"
    });
    expect(methods()).toEqual(["POST", "GET", "GET"]);
    for (const n of [1, 2]) {
      const [req, context] = transport.mock.calls[n]!;
      expect(req.url).toBe(origin + "/mega/v1/leads_read?page=" + n + "&page_size=20");
      expect(req.headers.get("X-Odoo-Database")).toBe(database);
      expect(req.headers.get("Authorization")).toBe("Bearer simulation-access-1");
      expect(req.headers.has("Content-Type")).toBe(false);
      expect(req.redirect).toBe("error");
      expect(req.credentials).toBe("omit");
      expect(req.cache).toBe("no-store");
      expect(req.body).toBeNull();
      expect(context).toEqual({});
    }
  });

  it.each([
    "name",
    "contact_name",
    "description",
    "phone",
    "email_from",
    "partner_name",
    "city",
    "type",
    "id"
  ])("preserves the receipt without retry on a mismatched %s", async (key) => {
    const { create, methods } = fixture(() =>
      page([{ ...row, [key]: key === "id" ? 999 : "private diagnostic" }])
    );
    const result = await create();
    expect(result).toEqual({ ...review, message: "ODOO_RECORD_MISMATCH" });
    expect(methods()).toEqual(["POST", "GET"]);
  });

  it("requires the reference even if all submitted contact fields match", async () => {
    const { verify } = fixture(() =>
      page([{ ...row, description: fields.description.split("\nTaskedin reference:")[0] }])
    );
    expect(await verify("75")).toEqual({ ...review, message: "ODOO_RECORD_MISMATCH" });
  });

  it("keeps user markup inert and compares it as literal text after reading the HTML", async () => {
    const note = "<b>Example</b> &amp; 2 < 3";
    const edited = { ...payload, submission: { ...payload.submission, message: note } };
    const expected = mapServiceRequestToOdooFields(edited)!;
    const description = expected.description.replace(
      note,
      "&lt;b&gt;Example&lt;/b&gt; &amp;amp; 2 &lt; 3"
    );
    const { connection, transport } = fixture(() =>
      page([{ ...row, description: "<p>" + description + "</p>" }])
    );
    const result = await createOdooService(connection).syncServiceRequest(edited);
    expect(result.status).toBe("success");
    expect(await transport.mock.calls[0]![0].json()).toMatchObject({ description });
  });

  it("verifies the configured mobile number through the provider's phone-only projection", async () => {
    const edited = { ...payload, mapping: { ...payload.mapping, phoneField: "mobile" as const } };
    const { connection, transport } = fixture(() => page([row]));
    expect((await createOdooService(connection).syncServiceRequest(edited)).status).toBe("success");
    const body = await transport.mock.calls[0]![0].json();
    expect(body).toMatchObject({ mobile: payload.submission.phone });
    expect(body).not.toHaveProperty("phone");
  });

  it("preserves a receipt when the creation response identifies another database", async () => {
    const { create, methods, transport } = fixture(() => page([row]));
    transport.mockResolvedValueOnce(
      Response.json({ success: true, database: "other", data: { id: 75 } }, { status: 201 })
    );
    expect(await create()).toEqual({ ...review, message: "ODOO_VERIFICATION_FAILED" });
    expect(methods()).toEqual(["POST"]);
  });

  it.each([
    () => new Response(null, { status: 429 }),
    () => new Response(null, { status: 503 }),
    () => Response.json({ success: false }),
    () => page([{ ...row, id: "75" }]),
    () => page([row], 2, 2),
    () => page([row, row]),
    () => page([{ ...row, junk: "x".repeat(512 * 1024) }]),
    () =>
      Response.json({
        success: true,
        database: "other",
        data: [row],
        pagination: { page: 1, page_size: 20, total_pages: 1 }
      }),
    () => {
      throw new Error("private provider detail");
    }
  ])("fails closed on unverified readback %#", async (response) => {
    const { create, methods } = fixture(response);
    expect(await create()).toEqual({ ...review, message: "ODOO_VERIFICATION_FAILED" });
    expect(methods()).toEqual(["POST", "GET"]);
  });

  it("never repeats the POST on a readback 401 and rotates at most once", async () => {
    const { create, transport } = fixture(() => new Response(null, { status: 401 }));
    expect(await create()).toEqual({ ...review, message: "ODOO_VERIFICATION_FAILED" });
    expect(transport.mock.calls.map(([request]) => new URL(request.url).pathname)).toEqual([
      "/mega/v1/leads_create",
      "/mega/v1/leads_read",
      "/mega/v1/auth/refresh",
      "/mega/v1/leads_read"
    ]);
  });

  it("retains the receipt when verification exhausts the single delivery deadline", async () => {
    vi.useFakeTimers();
    const { create, transport } = fixture(() => new Promise<Response>(() => undefined));
    const result = create();
    await vi.advanceTimersByTimeAsync(8000);
    expect(await result).toEqual({ ...review, message: "ODOO_VERIFICATION_FAILED" });
    expect(transport.mock.calls[1]?.[0].signal.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("read-only reconciliation", () => {
  it("recovers a unique lost receipt by reference without an insert", async () => {
    const { verify, methods } = fixture(() => page([row]));
    expect(await verify(null)).toMatchObject({ status: "success", externalRecordId: "75" });
    expect(methods()).toEqual(["GET"]);
  });
  it("cannot silently substitute another receipt when a known record is missing", async () => {
    const { verify, methods } = fixture(() => page([], 1, 0));
    expect(await verify("75")).toEqual({ ...review, message: "ODOO_RECORD_NOT_FOUND" });
    expect(methods()).toEqual(["GET"]);
  });
  it("does not recover a duplicated reference across pages", async () => {
    const { verify, methods } = fixture((request) =>
      new URL(request.url).searchParams.get("page") === "1"
        ? page([row], 1, 2)
        : page([{ ...row, id: 77 }], 2, 2)
    );
    const result = await verify();
    expect(result).toMatchObject({
      message: "ODOO_RECORD_MISMATCH",
      uncertain: true,
      retryable: false
    });
    expect(result.externalRecordId).toBeUndefined();
    expect(methods()).toEqual(["GET", "GET"]);
  });
  it("bounds page count and declines incomplete searches", async () => {
    const { verify, methods } = fixture((request) => {
      const current = Number(new URL(request.url).searchParams.get("page"));
      return page([{ id: current }], current, 1_000_000);
    });
    expect(await verify()).toMatchObject({ message: "ODOO_VERIFICATION_FAILED", uncertain: true });
    expect(methods()).toEqual(Array(10).fill("GET"));
  });
  it("does not request an invalid id or expose local metadata", async () => {
    const { verify, methods } = fixture(() => page([row]));
    expect(await verify("SIM-75")).toMatchObject({ message: "ODOO_INVALID_PAYLOAD" });
    expect(methods()).toHaveLength(0);
  });
});
