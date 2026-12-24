import { describe, expect, it, vi } from "vitest";
import {
  createOdooService,
  mapServiceRequestToOdooFields,
  odooSubmissionReference,
  type OdooSyncPayload,
  type OdooTokenStore,
  type OdooTransport
} from "./index.ts";
import { createSimulationTokenStore } from "./simulation.ts";

const trustedOrigin = "https://provider.example.invalid";
const payload: OdooSyncPayload = {
  targetObject: "crm_lead",
  mapping: { phoneField: "phone", includeCity: true, includeCompany: true, includeCountry: true },
  submission: {
    id: "sample",
    idempotencyKey: "test-correlation",
    fullName: "Example Customer",
    email: "customer@example.invalid",
    country: "EG",
    message: "Request a product tour."
  }
};

function service(transport: OdooTransport, tokens: OdooTokenStore = createSimulationTokenStore()) {
  return createOdooService({ trustedOrigin, database: "fixture", transport, tokens });
}
function success(request: Request) {
  if (request.method === "GET")
    return Response.json({
      success: true,
      database: "fixture",
      data: [{ id: 42, ...mapServiceRequestToOdooFields(payload) }],
      pagination: { page: 1, page_size: 20, total_pages: 1 }
    });
  return Response.json({ data: { id: 42 } }, { status: 201 });
}
const uncertain = {
  status: "failed",
  targetObject: "crm_lead",
  message: "ODOO_OUTCOME_UNKNOWN",
  uncertain: true,
  retryable: false
};

describe("CRM creation contract", () => {
  it("posts only mapped fields to one origin with database and bearer headers", async () => {
    const transport = vi.fn<OdooTransport>(async (request) => success(request));
    const result = await service(transport).syncServiceRequest(payload);
    expect(result).toEqual({
      status: "success",
      targetObject: "crm_lead",
      externalRecordId: "42",
      retryable: false
    });
    expect(transport).toHaveBeenCalledTimes(2);
    const [request, context] = transport.mock.calls[0]!;
    expect(context.localKey).toBe(payload.submission.idempotencyKey);
    expect(request.url).toBe(trustedOrigin + "/mega/v1/leads_create");
    expect(request.method).toBe("POST");
    expect(request.redirect).toBe("error");
    expect(request.cache).toBe("no-store");
    expect(request.credentials).toBe("omit");
    expect(request.headers.get("X-Odoo-Database")).toBe("fixture");
    expect(request.headers.get("Authorization")).toBe("Bearer simulation-access-1");
    expect(request.headers.get("Content-Type")).toBe("application/json");
    expect(request.headers.has("Idempotency-Key")).toBe(false);
    expect(await request.json()).toEqual({
      name: "Taskedin service request",
      type: "lead",
      contact_name: "Example Customer",
      email_from: "customer@example.invalid",
      description:
        "Request a product tour.\nCountry: EG\nSource: Taskedin Marketing Website\nTaskedin reference: " +
        odooSubmissionReference(payload.submission.id)
    });
  });

  it.each([
    "http://example.invalid",
    "https://127.0.0.1",
    "https://localhost",
    "https://example.invalid:444",
    "https://example.invalid/untrusted",
    "https://name@example.invalid",
    "https://example.invalid?flag"
  ])("does not construct an adapter for %s", (origin) => {
    const transport = vi.fn<OdooTransport>();
    expect(() =>
      createOdooService({
        trustedOrigin: origin,
        database: "fixture",
        transport,
        tokens: createSimulationTokenStore()
      })
    ).toThrow("Invalid Odoo configuration");
    expect(transport).not.toHaveBeenCalled();
  });

  it.each([null, false, undefined, 0, -1, "1", 1.1, Number.MAX_SAFE_INTEGER + 1, {}, []])(
    "pauses on invalid receipt %j",
    async (id) => {
      const result = await service(async () =>
        Response.json({ data: { id } }, { status: 201 })
      ).syncServiceRequest(payload);
      expect(result).toEqual(uncertain);
    }
  );

  it.each([
    () => Response.json({ data: { id: 123 } }, { status: 200 }),
    () => Response.json({ success: false, data: { id: 123 } }, { status: 201 }),
    () => Response.json({ error: "internal info", data: { id: 123 } }, { status: 201 }),
    () => Response.json({ result: 123 }, { status: 201 }),
    () => new Response("{", { status: 201, headers: { "Content-Type": "application/json" } }),
    () => new Response('{"data":{"id":123}}', { status: 201 }),
    () => Response.json({ data: { id: 123 }, extra: "x".repeat(64 * 1024) }, { status: 201 }),
    () =>
      Response.json({ data: { id: 123 } }, { status: 201, headers: { "Content-Length": "999999" } })
  ])("never accepts an unexpected success body %#", async (makeResponse) => {
    expect(await service(async () => makeResponse()).syncServiceRequest(payload)).toEqual(
      uncertain
    );
  });

  it.each([302, 408, 500, 502, 503, 504])(
    "avoids replaying an ambiguous HTTP %i",
    async (status) => {
      const transport = vi.fn<OdooTransport>(async () => new Response(null, { status }));
      expect(await service(transport).syncServiceRequest(payload)).toEqual(uncertain);
      expect(transport).toHaveBeenCalledOnce();
    }
  );

  it.each([
    [403, "ODOO_FORBIDDEN"],
    [409, "ODOO_CONFLICT"],
    [422, "ODOO_REJECTED"]
  ] as const)("preserves a fixed error code on HTTP %i", async (status, message) => {
    const result = await service(async () =>
      Response.json({ internal: payload.submission }, { status })
    ).syncServiceRequest(payload);
    expect(result).toEqual({
      status: "failed",
      targetObject: "crm_lead",
      message,
      retryable: false,
      ...(status === 409 ? { uncertain: true } : {})
    });
  });

  it("uses Retry-After seconds or HTTP dates and refuses excess delay", async () => {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(new Date("2026-01-01T00:00:00Z"));
      const request = (value: string) =>
        service(
          async () => new Response(null, { status: 429, headers: { "Retry-After": value } })
        ).syncServiceRequest(payload);
      expect(await request("40")).toMatchObject({ retryAfterMs: 40_000, retryable: true });
      expect(await request("Thu, 01 Jan 2026 00:00:12 GMT")).toMatchObject({
        retryAfterMs: 12_000,
        retryable: true
      });
      expect(await request("86401")).toMatchObject({ retryable: false });
      expect(await request("bogus")).toMatchObject({ retryable: false });
    } finally {
      vi.useRealTimers();
    }
  });

  it("keeps provider exceptions and secrets out of results", async () => {
    expect(
      await service(async () => {
        throw new Error("secret details");
      }).syncServiceRequest(payload)
    ).toEqual(uncertain);
  });

  it("enforces a total deadline even for a stalled body", async () => {
    vi.useFakeTimers();
    try {
      const cancelled = vi.fn();
      const stalled = new ReadableStream<Uint8Array>({ cancel: cancelled });
      const transport = vi.fn<OdooTransport>(
        async () =>
          new Response(stalled, { status: 201, headers: { "Content-Type": "application/json" } })
      );
      const pending = service(transport).syncServiceRequest(payload);
      await vi.advanceTimersByTimeAsync(8_000);
      expect(await pending).toEqual(uncertain);
      expect(transport.mock.calls[0]![0].signal.aborted).toBe(true);
      expect(cancelled).toHaveBeenCalledOnce();
      expect(vi.getTimerCount()).toBe(0);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe("token renewal", () => {
  it("does not call the provider with missing credentials", async () => {
    const transport = vi.fn<OdooTransport>();
    const tokens = createSimulationTokenStore();
    tokens.read = async () => ({ version: "1", accessToken: "" });
    expect(await service(transport, tokens).syncServiceRequest(payload)).toMatchObject({
      message: "ODOO_AUTH_FAILED",
      retryable: false
    });
    expect(transport).not.toHaveBeenCalled();
  });

  it("does not retry creation unless the rotated pair was committed", async () => {
    const transport = vi.fn<OdooTransport>(async (request) =>
      request.url.endsWith("/auth/refresh")
        ? Response.json({ token: "new-access", refresh_token: "new-refresh" })
        : new Response(null, { status: 401 })
    );
    const tokens = createSimulationTokenStore();
    tokens.rotateIfCurrent = async (_, renew) => {
      await renew("old-refresh");
      throw new Error("private diagnostic");
    };
    expect(await service(transport, tokens).syncServiceRequest(payload)).toEqual({
      targetObject: "crm_lead",
      status: "failed",
      message: "ODOO_REFRESH_FAILED",
      retryable: false
    });
    expect(transport).toHaveBeenCalledTimes(2);
  });

  it("shares one atomic rotation across concurrent workers and retries with the committed pair", async () => {
    const tokens = createSimulationTokenStore();
    const transport = vi.fn<OdooTransport>(async (request) => {
      if (request.url.endsWith("/auth/refresh")) {
        return Response.json({
          token: "simulation-access-2",
          refresh_token: "simulation-refresh-2"
        });
      }
      return request.headers.get("Authorization") === "Bearer simulation-access-2"
        ? success(request)
        : new Response(null, { status: 401 });
    });
    const results = await Promise.all(
      [service(transport, tokens), service(transport, tokens)].map((client) =>
        client.syncServiceRequest(payload)
      )
    );
    expect(results.map((result) => result.externalRecordId)).toEqual(["42", "42"]);
    const refresh = transport.mock.calls.filter(
      ([request]) => request.url === trustedOrigin + "/mega/v1/auth/refresh"
    );
    expect(refresh).toHaveLength(1);
    const [request, meta] = refresh[0]!;
    expect(meta).toEqual({});
    expect(request.method).toBe("POST");
    expect(request.headers.has("Authorization")).toBe(false);
    expect(request.headers.get("X-Odoo-Database")).toBe("fixture");
    expect(await request.json()).toEqual({
      database: "fixture",
      refresh_token: "simulation-refresh-1"
    });
    const renewal = vi.fn();
    await tokens.rotateIfCurrent("1", renewal, new AbortController().signal);
    expect(renewal).not.toHaveBeenCalled();
  });

  it("never refreshes twice after rejection", async () => {
    const transport = vi.fn<OdooTransport>(async (request) =>
      request.url.endsWith("/auth/refresh")
        ? Response.json({ token: "new-access", refresh_token: "new-refresh" })
        : new Response(null, { status: 401 })
    );
    expect(await service(transport).syncServiceRequest(payload)).toMatchObject({
      message: "ODOO_AUTH_FAILED",
      retryable: false
    });
    expect(transport).toHaveBeenCalledTimes(3);
  });

  it.each([
    {},
    { token: "new" },
    { token: "", refresh_token: "new" },
    { token: "\n", refresh_token: "new" },
    { token: "new", refresh_token: "simulation-refresh-1" }
  ])("suspends a bad rotation %#", async (json) => {
    const transport = vi.fn<OdooTransport>(async (request) =>
      request.url.endsWith("/auth/refresh")
        ? Response.json(json)
        : new Response(null, { status: 401 })
    );
    const client = service(transport);
    expect(await client.syncServiceRequest(payload)).toMatchObject({
      message: "ODOO_REFRESH_FAILED",
      retryable: false
    });
    expect(await client.syncServiceRequest(payload)).toMatchObject({
      message: "ODOO_AUTH_FAILED",
      retryable: false
    });
    expect(transport).toHaveBeenCalledTimes(2);
  });
});
