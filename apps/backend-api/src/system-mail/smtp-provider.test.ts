import { randomBytes } from "node:crypto";
import { Resolver } from "node:dns/promises";
import {
  BadRequestException,
  ConflictException,
  ServiceUnavailableException
} from "@nestjs/common";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SmtpProvider } from "./smtp-provider.js";
import { pinSmtpHost, publicAddress, smtpEndpoints } from "./smtp-endpoints.js";
import { SystemMailer } from "./system-mailer.js";

const { sendMail, close, transport } = vi.hoisted(() => {
  const sendMail = vi.fn(),
    close = vi.fn();
  return { sendMail, close, transport: vi.fn(() => ({ sendMail, close })) };
});
vi.mock("nodemailer", () => ({ createTransport: transport }));

const settings = {
  host: "smtp.example.test",
  port: 587,
  tls: "starttls",
  username: "test-user",
  secret: "example-only-password",
  sender: "sender@example.test"
};
const capture = {
  ...settings,
  host: "127.0.0.1",
  port: 1025,
  tls: "capture",
  username: "",
  secret: ""
};
const actor = "staff-test";

function fixture() {
  let row: { version: number; sealed: string | null } = { version: 1, sealed: null };
  const values: Record<string, unknown> = {
    ADMIN_SITE_URL: "http://localhost:3001",
    APP_ENV: "test",
    MAIL_TRANSPORT: "disabled",
    SMTP_ALLOWED_HOSTS: "smtp.example.test,other.example.test,127.0.0.1"
  };
  const config = { get: (name: string) => values[name] };
  const audit = { write: vi.fn() };
  const log = { create: vi.fn().mockResolvedValue({ id: "log" }), update: vi.fn() };
  const integrationProfile = {
    findUnique: async () => row,
    updateMany: vi.fn(async ({ where, data }) => {
      if (where.id !== "smtp" || where.version !== row.version) return { count: 0 };
      row = data;
      return { count: 1 };
    })
  };
  const db = {
    integrationProfile,
    systemEmailPolicy: { findUnique: vi.fn().mockResolvedValue(null) },
    systemEmailTemplate: { findUnique: vi.fn().mockResolvedValue(null) },
    systemEmailLog: log,
    $transaction: async (callback: (client: unknown) => unknown) => callback(db)
  };
  type Inputs = ConstructorParameters<typeof SmtpProvider>;
  const client = db as unknown as Inputs[0];
  const provider = new SmtpProvider(
    client,
    config as unknown as Inputs[1],
    audit as unknown as Inputs[2]
  );
  const mailer = new SystemMailer(client, provider);
  return { values, audit, log, provider, mailer, db, row: () => row };
}

beforeEach(() => {
  vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", randomBytes(32).toString("hex"));
  vi.clearAllMocks();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});

describe("dashboard SMTP profile", () => {
  it("encrypts the whole profile and never returns a saved password or writes it in audit", async () => {
    const { provider, row, audit, mailer } = fixture();
    expect(await mailer.available()).toBe(false);
    const result = await provider.update(1, settings, actor);
    expect(result).toMatchObject({ version: 2, managed: true, settings: { hasPassword: true } });
    expect(await provider.get()).toEqual(result);
    expect(await mailer.status()).toMatchObject({
      mode: "smtp",
      providerVersion: 2,
      from: settings.sender
    });
    expect(audit.write).toHaveBeenCalledWith(
      expect.objectContaining({
        actorId: actor,
        entityType: "IntegrationProfile",
        entityId: "smtp",
        action: "system.email_provider_updated",
        metadata: { version: 2, enabled: true }
      }),
      expect.anything()
    );
    expect(JSON.stringify([row(), result, audit.write.mock.calls])).not.toContain(settings.secret);
    expect(row().sealed).not.toContain(settings.sender);
    expect(JSON.stringify(audit.write.mock.calls[0]![0])).not.toContain(settings.username);
    await expect(provider.update(1, null, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(audit.write).toHaveBeenCalledTimes(1);
  });

  it("rejects an update lost after the version check", async () => {
    const { db, audit, provider } = fixture();
    db.integrationProfile.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(provider.update(1, settings, actor)).rejects.toBeInstanceOf(ConflictException);
    expect(audit.write).not.toHaveBeenCalled();
  });

  it("keeps a password only for the same login and endpoint, supports rotation and explicit removal", async () => {
    const { provider } = fixture();
    await provider.update(1, settings, actor);
    const retained = { ...settings, secret: "", sender: "changed@example.test" };
    await provider.update(2, retained, actor);
    expect(await provider.runtime()).toMatchObject({
      config: { transportOptions: { auth: { pass: settings.secret } } }
    });
    for (const change of [
      { username: "other" },
      { host: "other.example.test" },
      { port: 2525 },
      { tls: "tls" }
    ]) {
      await expect(provider.update(3, { ...retained, ...change }, actor)).rejects.toBeInstanceOf(
        BadRequestException
      );
    }
    await provider.update(3, { ...retained, secret: "replacement-fixture" }, actor);
    expect(await provider.runtime()).toMatchObject({
      config: { transportOptions: { auth: { pass: "replacement-fixture" } } }
    });
    await provider.update(4, { ...retained, username: "" }, actor);
    expect((await provider.get()).settings?.hasPassword).toBe(false);
    expect(await provider.runtime()).not.toHaveProperty("config.transportOptions.auth");
  });

  it("blocks removed hosts, unavailable keys and unreadable profiles even with a working server fallback", async () => {
    const { provider, values, mailer } = fixture();
    Object.assign(values, {
      MAIL_TRANSPORT: "smtp",
      SMTP_FROM: settings.sender,
      SMTP_HOST: capture.host,
      SMTP_PORT: 1025,
      SMTP_TLS_MODE: "capture"
    });
    expect(await mailer.available()).toBe(true);
    await provider.update(1, settings, actor);
    values.SMTP_ALLOWED_HOSTS = "";
    expect(await mailer.available()).toBe(false);
    values.SMTP_ALLOWED_HOSTS = settings.host;
    vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", "");
    expect(await provider.get()).toMatchObject({
      managed: true,
      ready: false,
      blocked: true,
      settings: null
    });
    await expect(provider.update(2, null, actor)).rejects.toBeInstanceOf(
      ServiceUnavailableException
    );
    vi.stubEnv("INTEGRATION_ENCRYPTION_KEY", randomBytes(32).toString("hex"));
    expect(await mailer.available()).toBe(false);
    await provider.update(2, null, actor);
    expect(await mailer.status()).toMatchObject({ mode: "capture", providerVersion: 3 });
    expect(transport).not.toHaveBeenCalled();
  });

  it.each([
    { host: "bad.example.test" },
    { host: "smtp.example.test." },
    { port: 65536 },
    { username: "" },
    { secret: "" },
    { sender: "bad\n@example.test" },
    { username: "bad\r" },
    { tls: "plain" },
    { tls: "capture" },
    { auth: {} },
    { rejectUnauthorized: false },
    { ...capture, username: "user", secret: "pass" },
    { ...capture, tls: "tls" },
    { ...capture, port: 25 }
  ])("rejects invalid connection %# before creating transport", async (change) => {
    const { provider } = fixture();
    await expect(provider.update(1, { ...settings, ...change }, actor)).rejects.toBeInstanceOf(
      BadRequestException
    );
    expect(transport).not.toHaveBeenCalled();
  });

  it("scopes test sends to the current versions and reuses the active profile for account email", async () => {
    const { provider, mailer, db, log } = fixture();
    await provider.update(1, capture, actor);
    const to = "account@example.test";
    const expected = { providerVersion: 2, policyVersion: 0 };
    await expect(mailer.test(to, "en", { ...expected, providerVersion: 1 })).rejects.toBeInstanceOf(
      ConflictException
    );
    await expect(mailer.test(to, "en", { ...expected, policyVersion: 1 })).rejects.toBeInstanceOf(
      ConflictException
    );
    expect(log.create).not.toHaveBeenCalled();
    sendMail.mockResolvedValue({ accepted: [to] });
    expect(await mailer.test(to, "ar", expected)).toEqual({ status: "CAPTURED" });
    await mailer.account("INVITE", { to, token: "dummy-token", ttlMinutes: 60 });
    expect(transport).toHaveBeenCalledWith(
      expect.objectContaining({ host: capture.host, ignoreTLS: true })
    );
    expect(close).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.create.mock.calls)).not.toContain("dummy-token");
    db.systemEmailPolicy.findUnique.mockResolvedValue({ enabled: false, version: 0 });
    await expect(mailer.test(to, "en", expected)).rejects.toBeInstanceOf(
      ServiceUnavailableException
    );
    expect(sendMail).toHaveBeenCalledTimes(2);
  });
});

describe("approved SMTP destinations", () => {
  it("only pins Mailpit to a private service address", async () => {
    const resolve = vi.spyOn(Resolver.prototype, "resolve4").mockResolvedValue(["172.18.0.5"]);
    vi.spyOn(Resolver.prototype, "resolve6").mockResolvedValue([]);
    const opts = { host: "mailpit", ignoreTLS: true };
    expect((await pinSmtpHost(opts)).host).toBe("172.18.0.5");
    resolve.mockResolvedValue(["93.184.216.34"]);
    await expect(pinSmtpHost(opts)).rejects.toThrow("unavailable");
  });
  it("rejects host syntax tricks and production capture", () => {
    expect(
      smtpEndpoints(
        "127.0.0.1, localhost, ::1, mailpit, 169.254.169.254, foo@example.test, *.example.test, 0x7f.1, SMTP.EXAMPLE.TEST",
        "production"
      )
    ).toEqual([{ host: "smtp.example.test", capture: false }]);
    for (const address of [
      "0.0.0.0",
      "10.0.0.12",
      "127.0.0.1",
      "169.254.169.254",
      "192.168.1.50",
      "172.16.0.1",
      "::",
      "::1",
      "::ffff:127.0.0.1",
      "fd00::1",
      "fe80::1",
      "2001:db8::2",
      "2002::1",
      "100.64.0.1"
    ])
      expect(publicAddress(address)).toBe(false);
  });
  it("pins a checked address for TLS and checks all answers again on each send", async () => {
    const resolve4 = vi.spyOn(Resolver.prototype, "resolve4").mockResolvedValue(["93.184.216.34"]);
    vi.spyOn(Resolver.prototype, "resolve6").mockResolvedValue([]);
    const options = { host: settings.host, requireTLS: true };
    expect(await pinSmtpHost(options)).toMatchObject({
      host: "93.184.216.34",
      requireTLS: true,
      servername: settings.host,
      tls: { servername: settings.host, rejectUnauthorized: true }
    });
    resolve4.mockResolvedValue(["93.184.216.34", "127.0.0.1"]);
    const { mailer, provider, log } = fixture();
    await provider.update(1, settings, actor);
    await expect(
      mailer.test("account@example.test", "en", { providerVersion: 2, policyVersion: 0 })
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(log.update).toHaveBeenCalledWith({
      where: { id: "log" },
      data: { status: "FAILED", reason: "SMTP_ERROR" }
    });
    expect(transport).not.toHaveBeenCalled();
  });
});
