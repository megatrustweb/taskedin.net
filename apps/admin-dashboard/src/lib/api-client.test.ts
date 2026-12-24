import { describe, expect, it, vi } from "vitest";
import { AdminApiClient } from "./api-client";
import type { ApiClientError } from "./api-client";

describe("AdminApiClient", () => {
  it("keeps staff Odoo reads on the Admin proxy even with a separate public API host", async () => {
    const fetch = vi.fn(async () => Response.json({ items: [] }));
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "https://public-api.example.test/api/v1");
    vi.stubGlobal("fetch", fetch);
    try {
      await expect(new AdminApiClient().odoo.campaigns()).resolves.toEqual({ items: [] });
      expect(fetch).toHaveBeenCalledExactlyOnceWith(
        "/api/v1/odoo/campaigns",
        expect.objectContaining({ credentials: "include" })
      );
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });

  it("uses the current Admin host and preserves an HTML gateway rejection without exposing its body", async () => {
    const fetch = vi.fn(async () => new Response("<html>Internal details</html>", { status: 405 }));
    vi.stubGlobal("fetch", fetch);
    try {
      const client = new AdminApiClient();
      await expect(
        client.updateSiteSettings({ siteUrl: "https://new.example" })
      ).rejects.toMatchObject({ status: 405, body: undefined });
      expect(fetch).toHaveBeenCalledWith(
        "/api/v1/settings/site",
        expect.objectContaining({ credentials: "include", method: "PATCH" })
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("normalizes backend errors", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ message: ["email is required"] }), { status: 400 })
      )
    );

    const client = new AdminApiClient("http://api.test", () => "token");

    const expected: Pick<ApiClientError, "message" | "status"> = {
      message: "email is required",
      status: 400
    };
    await expect(client.get("/broken")).rejects.toMatchObject(expected);

    vi.unstubAllGlobals();
  });

  it("exposes bounded login-attempt and body-first retry feedback", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              attemptsRemaining: 3,
              retryAfterSeconds: 61,
              message: "Too many sign-in attempts."
            }),
            { headers: { "Retry-After": "120" }, status: 429 }
          )
      )
    );
    const client = new AdminApiClient("http://api.test");

    await expect(client.login("admin@example.test", "wrong", false)).rejects.toMatchObject({
      attemptsRemaining: 3,
      retryAfterSeconds: 61,
      status: 429
    });

    vi.unstubAllGlobals();
  });

  it("uses a valid Retry-After seconds header only when the body omits it", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(JSON.stringify({ message: "Rate limited." }), {
            headers: { "Retry-After": "45" },
            status: 429
          })
      )
    );
    const client = new AdminApiClient("http://api.test");

    await expect(client.login("admin@example.test", "wrong", false)).rejects.toMatchObject({
      retryAfterSeconds: 45
    });

    vi.unstubAllGlobals();
  });

  it.each(["-1", "0", "86401", "Wed, 21 Oct 2026 07:28:00 GMT", "not-a-number"])(
    "rejects an unsafe Retry-After header value: %s",
    async (retryAfter) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(
          async () =>
            new Response(JSON.stringify({ message: "Rate limited." }), {
              headers: { "Retry-After": retryAfter },
              status: 429
            })
        )
      );
      const client = new AdminApiClient("http://api.test");

      await expect(client.login("admin@example.test", "wrong", false)).rejects.toMatchObject({
        retryAfterSeconds: undefined
      });

      vi.unstubAllGlobals();
    }
  );

  it("normalizes legacy /auth/me staff identities at the network boundary", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              id: "staff-1",
              email: "local.admin@example.test",
              roles: ["super_admin"],
              permissions: ["pages.read"]
            }),
            { status: 200 }
          )
      )
    );

    const client = new AdminApiClient("http://api.test", () => "token");
    await expect(client.me()).resolves.toMatchObject({
      displayName: "Local Admin",
      status: "ACTIVE",
      roles: [{ key: "super_admin" }]
    });

    vi.unstubAllGlobals();
  });

  it("uses cookie credentials and sends the selected login persistence", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          sessionExpiresAt: "2026-09-12T10:00:00.000Z",
          staff: {
            id: "staff-1",
            email: "admin@example.test",
            roles: [],
            permissions: []
          }
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);
    const client = new AdminApiClient("http://api.test");

    await client.login("admin@example.test", "password", true);

    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/auth/login",
      expect.objectContaining({
        body: JSON.stringify({
          email: "admin@example.test",
          password: "password",
          rememberMe: true
        }),
        credentials: "include",
        method: "POST"
      })
    );

    vi.unstubAllGlobals();
  });

  it("reports protected 401s without treating session probes or failed login as expiry", async () => {
    const onUnauthorized = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockImplementation(
          async () =>
            new Response(JSON.stringify({ message: "Authentication required." }), { status: 401 })
        )
    );
    const client = new AdminApiClient("http://api.test", () => null, onUnauthorized);

    await expect(client.session()).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(client.get("/cms/pages")).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    await expect(client.login("admin@example.test", "wrong", false)).rejects.toMatchObject({
      status: 401
    });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    vi.unstubAllGlobals();
  });

  it("keeps the authenticated session when the current password is incorrect", async () => {
    const onUnauthorized = vi.fn();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            code: "CURRENT_PASSWORD_INVALID",
            message: "Current password is incorrect."
          }),
          { status: 401 }
        )
      )
    );
    const client = new AdminApiClient("http://api.test", () => null, onUnauthorized);

    await expect(
      client.profile.changePassword({
        currentPassword: "wrong-password",
        newPassword: "different-password-123"
      })
    ).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).not.toHaveBeenCalled();

    vi.unstubAllGlobals();
  });

  it("uses the paginated Pages endpoint and bulk-status contract", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            items: [],
            pagination: {
              page: 2,
              pageSize: 20,
              totalItems: 0,
              totalPages: 1,
              hasPreviousPage: false,
              hasNextPage: false
            }
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ updatedCount: 2 }), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const client = new AdminApiClient("http://api.test", () => "token");

    await client.pages("?page=2&pageSize=20");
    await client.bulkPageStatus(
      ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"],
      "PUBLISHED"
    );

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "http://api.test/cms/pages?page=2&pageSize=20",
      expect.objectContaining({ headers: expect.any(Headers) })
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "http://api.test/cms/pages/bulk-status",
      expect.objectContaining({
        method: "PATCH",
        body: expect.stringContaining('"status":"PUBLISHED"')
      })
    );

    vi.unstubAllGlobals();
  });

  it("exposes popup operations as a separate domain adapter", () => {
    const client = new AdminApiClient("http://api.test");
    expect(client.popups).toEqual(
      expect.objectContaining({
        list: expect.any(Function),
        activate: expect.any(Function),
        resetDismissal: expect.any(Function)
      })
    );
  });

  it("exposes popup lead operations as a separate forms domain adapter", () => {
    const client = new AdminApiClient("http://api.test");
    expect(client.popupLeads).toEqual(
      expect.objectContaining({
        search: expect.any(Function),
        get: expect.any(Function),
        updateStatus: expect.any(Function)
      })
    );
  });

  it("loads and validates protected app-download metrics from the encoded subject path", async () => {
    const metrics = {
      available: true,
      totalScans: 12,
      iosScans: 5,
      androidScans: 6,
      otherScans: 1,
      lastScannedAt: "2026-09-28T10:30:00.000Z"
    } as const;
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(metrics), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    const client = new AdminApiClient("http://api.test", () => "token");

    await expect(client.appDownloadMetrics("widget/with space")).resolves.toEqual(metrics);
    expect(fetchMock).toHaveBeenCalledWith(
      "http://api.test/cms/app-download-metrics/widget%2Fwith%20space",
      expect.objectContaining({ credentials: "include", headers: expect.any(Headers) })
    );

    vi.unstubAllGlobals();
  });

  it("rejects malformed app-download metrics at the client boundary", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ available: true, totalScans: -1 }), { status: 200 })
        )
    );
    const client = new AdminApiClient("http://api.test", () => "token");

    await expect(client.appDownloadMetrics("widget-1")).rejects.toThrow();

    vi.unstubAllGlobals();
  });
});
