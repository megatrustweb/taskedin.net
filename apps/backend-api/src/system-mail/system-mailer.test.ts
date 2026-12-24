import { beforeEach, describe, expect, it, vi } from "vitest";
import { SystemMailer } from "./system-mailer.js";
import { SmtpProvider } from "./smtp-provider.js";
import { defaults, events, validateCopy, eventPermission } from "./mail-templates.js";

const sendMail = vi.hoisted(() => vi.fn());
vi.mock("nodemailer", () => ({ createTransport: () => ({ sendMail, close: vi.fn() }) }));

function fixture(enabled = true) {
  const settings: Record<string, unknown> = {
    APP_ENV: "test",
    MAIL_TRANSPORT: enabled ? "smtp" : "disabled",
    ADMIN_SITE_URL: "http://localhost:3001",
    SMTP_PORT: 1025,
    SMTP_HOST: "127.0.0.1",
    SMTP_TLS_MODE: "capture",
    SMTP_FROM: "sender@example.test"
  };
  const store = { findUnique: async () => null };
  const log = { create: vi.fn().mockResolvedValue({ id: "entry" }), update: vi.fn() };
  const db = {
    integrationProfile: { findUnique: async () => ({ version: 1, sealed: null }) },
    systemEmailPolicy: store,
    systemEmailTemplate: store,
    systemEmailLog: log
  };
  type Inputs = ConstructorParameters<typeof SystemMailer>;
  const service = new SystemMailer(
    db as unknown as Inputs[0],
    new SmtpProvider(db as never, { get: (k: string) => settings[k] } as never, {} as never)
  );
  return { service, log };
}
const reset = { token: "example-test-token", ttlMinutes: 23, to: "staff@example.test" };

describe("system delivery", () => {
  it("requires read access to the specific notification destination", () => {
    expect(eventPermission("CONTACT")).toBe("forms.read");
    expect(eventPermission("QUOTE")).toBe("quotes.read");
    expect(eventPermission("POPUP")).toBe("popup_leads.read");
    expect(eventPermission("SECURITY")).toBe("system.read");
    expect(eventPermission("INTEGRATION")).toBe("odoo.read");
  });
  beforeEach(() => sendMail.mockReset());
  it("disallows disabled transport without creating a pending entry", async () => {
    const { service, log } = fixture(false);
    expect(await service.available()).toBe(false);
    await expect(service.sendReset(reset)).rejects.toThrow("disabled");
    expect(log.create).not.toHaveBeenCalled();
    expect(sendMail).not.toHaveBeenCalled();
  });
  it("keeps the reset credential in the fragment and out of the log", async () => {
    const { service, log } = fixture();
    sendMail.mockResolvedValue({ accepted: [reset.to] });
    await service.sendReset(reset);
    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        text: expect.stringContaining("http://localhost:3001/reset-password#token=" + reset.token)
      })
    );
    expect(log.update).toHaveBeenCalledWith({
      where: { id: "entry" },
      data: { status: "CAPTURED" }
    });
    const payload = JSON.stringify([log.create.mock.calls, log.update.mock.calls]);
    expect(payload).not.toContain(reset.to);
    expect(payload).not.toContain(reset.token);
  });
  it("never serializes transport errors or reports a rejected recipient as accepted", async () => {
    const { service, log } = fixture();
    sendMail.mockResolvedValueOnce({ accepted: [] }).mockRejectedValueOnce(new Error(reset.token));
    for (let index = 0; index < 2; index++)
      await expect(
        service.test(reset.to, "ar", { providerVersion: 1, policyVersion: 0 })
      ).rejects.toThrow("could not be confirmed");
    expect(log.update).toHaveBeenCalledWith({
      where: { id: "entry" },
      data: { status: "FAILED", reason: "SMTP_ERROR" }
    });
    expect(JSON.stringify(log.update.mock.calls)).not.toContain(reset.token);
  });
  it.each(events)("validates both language variants of %s as plain text", (event) => {
    const copy = defaults(event);
    expect(() => validateCopy(event, copy)).not.toThrow();
    for (const change of [
      { subjectAr: "header\r\ninjection" },
      { bodyEn: "no link" },
      { bodyAr: copy.bodyAr + "{{link}}" },
      { bodyAr: copy.bodyAr + "{{script}}" },
      { bodyEn: copy.bodyEn + " https://example.invalid" },
      { bodyEn: copy.bodyEn + "<b>bad</b>" }
    ]) {
      expect(() => validateCopy(event, { ...copy, ...change })).toThrow();
    }
  });
});
