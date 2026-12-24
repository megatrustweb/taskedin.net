import "reflect-metadata";
import { GUARDS_METADATA } from "@nestjs/common/constants.js";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { randomBytes } from "node:crypto";
import { knownLeadFields, allowedOdooOrigins } from "@taskedin/shared-types-validation";
import { sealProfile } from "@taskedin/database/profile-encryption";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import { ConnectionController } from "./connection.controller.js";
import { ConnectionService } from "./connection.service.js";
import { probeConnection } from "./connection-probe.js";

const origin = "https://crm.example.invalid";
const config = {
  origin,
  database: "qa",
  login: "account",
  accountPassword: "fixture",
  appKey: "app",
  accessToken: "old",
  refreshToken: "renew"
};
const mapping = {
  phoneField: "phone" as const,
  includeCompany: true,
  includeCity: true,
  includeCountry: true
};
const identity = { data: { uid: 1, database: "qa" } };
const proof = { password: "fixture" };
beforeEach(() => {
  vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", randomBytes(32).toString("hex"));
  vi.stubEnv("ODOO_ALLOWED_ORIGINS", origin);
  vi.stubEnv("ODOO_SIMULATION_ENABLED", "false");
  vi.stubEnv("ODOO_SYNC_ENABLED", "true");
});
afterEach(() => {
  vi.unstubAllEnvs();
});
describe("provider verification", () => {
  const lead = (operation: string) => ({
    model: "crm.lead",
    operation,
    code: "leads_" + operation,
    fields: knownLeadFields
  });
  const profile = { database: "qa", success: true, user: { id: 7, login: config.login } };
  it("accepts a 201 login and verifies user, database and distinct read/create permissions", async () => {
    const data = [lead("delete"), lead("read"), lead("create")];
    const transport = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ token: "next", refresh_token: "renewed" }, { status: 201 })
      )
      .mockResolvedValueOnce(Response.json(profile))
      .mockResolvedValueOnce(Response.json({ success: true, database: "qa", data }));
    expect(await probeConnection(config, mapping, true, transport)).toMatchObject({
      checkCode: "READY",
      fields: knownLeadFields
    });
  });
  it.each([
    [lead("create")],
    [lead("read"), lead("read"), lead("create")],
    [lead("read"), { ...lead("create"), code: "leads_update" }],
    [lead("create"), { ...lead("read"), fields: ["name"] }],
    [lead("create"), { ...lead("read"), allowed: false }]
  ])("rejects incomplete or ambiguous lead grants %#", async (...data) => {
    const transport = vi
      .fn()
      .mockResolvedValueOnce(Response.json(profile))
      .mockResolvedValueOnce(Response.json({ data }));
    expect((await probeConnection(config, mapping, false, transport)).checkCode).toBe("FIELDS");
  });
  it.each([
    { ...profile, database: "other" },
    { ...profile, user: { id: 1, login: "different" } }
  ])("rejects mismatched account %#", async (item) => {
    const transport = vi.fn().mockResolvedValueOnce(Response.json(item));
    expect((await probeConnection(config, mapping, false, transport)).checkCode).toBe("RESPONSE");
    expect(transport).toHaveBeenCalledOnce();
  });
  it("denies untrusted or insecure destinations before making a request", async () => {
    const transport = vi.fn();
    for (const value of [
      "http://crm.example.invalid",
      origin + "/",
      origin + ":444",
      "https://127.0.0.1",
      "https://x.local",
      "https://user@crm.example.invalid"
    ]) {
      expect(allowedOdooOrigins({ ODOO_ALLOWED_ORIGINS: value })).toEqual([]);
      expect(
        (await probeConnection({ ...config, origin: value }, mapping, false, transport)).checkCode
      ).toBe("DENIED");
    }
    expect(transport).not.toHaveBeenCalled();
  });
  it.each([true, "refresh"] as const)(
    "uses the replacement token for identity and fields after %s",
    async (mode) => {
      const calls: Request[] = [];
      const transport: typeof fetch = async (url, init) => {
        const req = new Request(url, init);
        calls.push(req);
        return Response.json(
          [
            { token: "new", refresh_token: "next" },
            identity,
            {
              data: {
                models: [
                  {
                    model: "crm.lead",
                    allowed_fields: [...knownLeadFields, "other"],
                    operations: ["create", "read"]
                  }
                ]
              }
            }
          ][calls.length - 1]
        );
      };
      const result = await probeConnection(config, mapping, mode, transport);
      expect(result).toMatchObject({
        checkCode: "READY",
        fields: knownLeadFields,
        config: { accessToken: "new", refreshToken: "next" }
      });
      expect(calls.map((r) => new URL(r.url).pathname)).toEqual([
        "/mega/v1/auth/" + (mode === true ? "login" : "refresh"),
        "/mega/v1/auth/me",
        "/mega/v1/meta/models"
      ]);
      expect(calls[0]!.headers.has("authorization")).toBe(false);
      expect(await calls[0]!.json()).toEqual(
        mode === true
          ? { database: "qa", login: "account", password: "fixture", app_key: "app" }
          : { database: "qa", refresh_token: "renew" }
      );
      expect(
        calls
          .slice(1)
          .every((r) => r.headers.get("authorization") === "Bearer new" && r.method === "GET")
      ).toBe(true);
      expect(
        calls.every(
          (r) => r.redirect === "error" && r.credentials === "omit" && r.cache === "no-store"
        )
      ).toBe(true);
    }
  );
  it.each([
    { create: false, fields: knownLeadFields },
    { operations: ["read"], fields: knownLeadFields },
    { operations: ["create"], fields: knownLeadFields },
    { fields: knownLeadFields },
    { operations: { create: false }, fields: knownLeadFields },
    { create: true, fields: ["name"] },
    {}
  ])("requires compatible lead metadata", async (lead) => {
    const transport = vi
      .fn()
      .mockResolvedValueOnce(Response.json(identity))
      .mockResolvedValueOnce(Response.json({ "crm.lead": lead }));
    expect((await probeConnection(config, mapping, false, transport)).checkCode).toBe("FIELDS");
  });
  it("rejects malformed content, an oversized reply, a mismatched database and an unchanged token pair", async () => {
    for (const response of [
      new Response("bad"),
      Response.json({ ...identity, extra: "a".repeat(65536) }),
      Response.json({ uid: 1, database: "other" }),
      Response.json({ success: false })
    ]) {
      const transport = vi.fn().mockResolvedValue(response);
      expect((await probeConnection(config, mapping, false, transport)).checkCode).toBe("RESPONSE");
      expect(transport).toHaveBeenCalledOnce();
    }
    const same = await probeConnection(config, mapping, "refresh", async () =>
      Response.json({ token: "old", refresh_token: "renew" })
    );
    expect(same.checkCode).toBe("RESPONSE");
  });
});

function setup() {
  const row = {
    id: "odoo",
    version: 4,
    sealed: sealProfile("odoo", 4, config),
    fields: [...knownLeadFields],
    active: false,
    rotating: false,
    binding: "binding",
    checkedAt: new Date(0),
    checkCode: "READY"
  };
  const get = vi.fn().mockResolvedValue(row);
  const stepUp = vi.fn();
  const db = {
    integrationProfile: { findUniqueOrThrow: get },
    odooSettings: {
      findUniqueOrThrow: async () => ({ mapping, routes: ["demo_request"], enabled: false })
    },
    $transaction: vi.fn()
  };
  const service = new ConnectionService(db as never, { stepUp } as never, {} as never);
  return { row, service, db, get, stepUp };
}
describe("administrative safeguards", () => {
  it("requires trusted origins and independent permissions", () => {
    const c = ConnectionController.prototype;
    for (const [handler, ...keys] of [
      [c.save, "odoo.credentials.manage"],
      [c.test, "odoo.connection.test"],
      [c.renew, "odoo.credentials.manage", "odoo.connection.test"],
      [c.activate, "odoo.activate"]
    ] as const) {
      expect(Reflect.getMetadata(GUARDS_METADATA, handler)).toContain(TrustedAdminOriginGuard);
      expect(Reflect.getMetadata(PERMISSIONS_KEY, handler)).toEqual(["odoo.read", ...keys]);
    }
  });
  it("does not disclose credentials to the reader or administrator", async () => {
    const { service } = setup();
    const view = await service.view(false);
    expect(view).toMatchObject({ origins: [], hasLogin: false, hasTokens: false });
    expect(view.origin).toBeUndefined();
    expect(await service.view(true)).toMatchObject({ origin, hasTokens: true, hasLogin: true });
    for (const key of [
      "accessToken",
      "refreshToken",
      "accountPassword",
      "appKey",
      "sealed",
      "binding"
    ])
      expect(await service.view(true)).not.toHaveProperty(key);
  });
  it("checks proof before loading a credential and rejects stale changes", async () => {
    const { service, stepUp, get, db } = setup();
    stepUp.mockRejectedValueOnce(new Error("proof required"));
    const save = () => service.save({ proof, version: 2, connection: null }, "staff");
    await expect(save()).rejects.toThrow("proof required");
    expect(get).not.toHaveBeenCalled();
    await expect(save()).rejects.toMatchObject({ status: 409 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it("blocks an expired verification, an incompatible mapping and a disabled server", async () => {
    const { row, service, db } = setup();
    const activate = () => service.activate({ version: 4, proof, active: true }, "staff");
    await expect(activate()).rejects.toMatchObject({ status: 409 });
    row.checkedAt = new Date();
    row.fields = [];
    await expect(activate()).rejects.toMatchObject({ status: 409 });
    row.fields = [...knownLeadFields];
    vi.stubEnv("ODOO_SYNC_ENABLED", "false");
    await expect(activate()).rejects.toMatchObject({ status: 409 });
    expect(db.$transaction).not.toHaveBeenCalled();
  });
  it("prevents cross-database reuse and editing active settings", async () => {
    const { service, row } = setup();
    const save = () =>
      service.save({ proof, version: 4, connection: { origin, database: "other" } }, "staff");
    await expect(save()).rejects.toMatchObject({ status: 400 });
    row.active = true;
    await expect(save()).rejects.toMatchObject({ status: 409 });
  });
});
