import { randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { openProfile, sealProfile } from "./profile-encryption.ts";
import { connectionStore, readConnection } from "./odoo-connection.ts";

const origin = "https://crm.example.invalid";
const fixture = { origin, database: "qa", accessToken: "old", refreshToken: "once" };
beforeEach(() => {
  vi.stubEnv("APP_ENV", "test");
  vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", randomBytes(32).toString("hex"));
});
afterEach(() => {
  vi.unstubAllEnvs();
});

describe("provider encryption", () => {
  it("authenticates profile, version, environment, ciphertext and key", () => {
    const a = sealProfile("odoo", 1, fixture);
    expect(a).not.toEqual(sealProfile("odoo", 1, fixture));
    expect(openProfile("odoo", 1, a)).toEqual(fixture);
    const bytes = Buffer.from(a, "base64url");
    bytes[16] = bytes[16]! ^ 1;
    const fail = () => expect(() => openProfile("odoo", 1, a)).toThrow("PROFILE_UNAVAILABLE");
    expect(() => openProfile("odoo", 1, bytes.toString("base64url"))).toThrow(
      "PROFILE_UNAVAILABLE"
    );
    expect(() => openProfile("smtp", 1, a)).toThrow("PROFILE_UNAVAILABLE");
    expect(() => openProfile("odoo", 2, a)).toThrow("PROFILE_UNAVAILABLE");
    vi.stubEnv("APP_ENV", "staging");
    fail();
    vi.stubEnv("APP_ENV", "test");
    vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", randomBytes(32).toString("hex"));
    fail();
    vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", undefined);
    fail();
    expect(() => sealProfile("smtp", 1, fixture)).toThrow("PROFILE_KEY_UNAVAILABLE");
  });
});

function setup() {
  const row = {
    id: "odoo",
    active: true,
    binding: "setup",
    rotating: false,
    version: 2,
    sealed: sealProfile("odoo", 2, fixture)
  };
  const matches = (where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => row[k as keyof typeof row] === v);
  const tx = {
    integrationProfile: {
      findFirstOrThrow: async ({ where }: { where: Record<string, unknown> }) => {
        if (!matches(where)) throw new Error("inactive");
        return { ...row };
      },
      updateMany: async ({
        where,
        data
      }: {
        where: Record<string, unknown>;
        data: Record<string, unknown>;
      }) => {
        if (!matches(where)) return { count: 0 };
        Object.assign(row, data, { version: data.version ? row.version + 1 : row.version });
        return { count: 1 };
      }
    },
    auditLog: { create: vi.fn() }
  };
  const db = { ...tx, $transaction: (fn: (txArg: typeof tx) => unknown) => fn(tx) };
  const env = {
    ...process.env,
    ODOO_ALLOWED_ORIGINS: origin,
    ODOO_SYNC_ENABLED: "true",
    ODOO_SIMULATION_ENABLED: "false"
  };
  return { row, store: connectionStore(db as never, "setup", env), audit: tx.auditLog.create };
}
describe("persistent token exchange", () => {
  it("claims a single-use token once and preserves the encrypted replacement", async () => {
    const { row, store, audit } = setup();
    const signal = new AbortController().signal;
    const renew = vi.fn(async () => ({ accessToken: "new", refreshToken: "next" }));
    const results = await Promise.allSettled([
      store.rotateIfCurrent("2", renew, signal),
      store.rotateIfCurrent("2", renew, signal)
    ]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    await store.rotateIfCurrent("2", renew, signal);
    expect(renew).toHaveBeenCalledOnce();
    expect(await store.read(signal)).toEqual({ version: "3", accessToken: "new" });
    expect(readConnection(row as never).refreshToken).toBe("next");
    expect(audit).toHaveBeenCalledOnce();
    expect(JSON.stringify(audit.mock.calls)).not.toContain("next");
  });
  it("quarantines an ambiguous renewal and cannot reuse a previous binding", async () => {
    const { row, store } = setup();
    const signal = new AbortController().signal;
    row.binding = "replacement";
    await expect(store.read(signal)).rejects.toThrow("inactive");
    row.binding = "setup";
    const renew = vi.fn().mockRejectedValue(new Error("provider detail"));
    await expect(store.rotateIfCurrent("2", renew, signal)).rejects.toThrow(
      "ODOO_RENEWAL_REQUIRED"
    );
    expect(row).toMatchObject({ active: false, rotating: true, checkCode: "RENEW" });
    await expect(store.rotateIfCurrent("2", renew, signal)).rejects.toThrow("inactive");
    expect(renew).toHaveBeenCalledOnce();
  });
});
