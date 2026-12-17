import { describe, expect, it, vi } from "vitest";
import { PasswordResetMailer } from "./password-reset-mailer.js";

describe("PasswordResetMailer", () => {
  it("sends one internally composed reset message with an encoded token", async () => {
    const transport = { close: vi.fn(), sendMail: vi.fn().mockResolvedValue({}) };
    const mailer = new PasswordResetMailer(transport, {
      adminSiteUrl: "https://admin.example.test/",
      sender: "no-reply@example.test"
    });

    await mailer.sendReset({ to: "admin@example.test", token: "a+b&c", ttlMinutes: 30 });

    expect(transport.sendMail).toHaveBeenCalledWith({
      from: "no-reply@example.test",
      subject: "Taskedin staff password reset",
      text:
        "Reset your staff password: https://admin.example.test/reset-password?token=a%2Bb%26c\n" +
        "This link expires in 30 minutes.",
      to: { address: "admin@example.test", name: "" }
    });
  });

  it.each(["admin@example.test\nBcc: attacker@example.test", "not-an-email"])(
    "rejects an unsafe recipient without sending: %s",
    async (to) => {
      const transport = { close: vi.fn(), sendMail: vi.fn() };
      const mailer = new PasswordResetMailer(transport, {
        adminSiteUrl: "https://admin.example.test/",
        sender: "no-reply@example.test"
      });
      await expect(mailer.sendReset({ to, token: "token", ttlMinutes: 30 })).rejects.toThrow();
      expect(transport.sendMail).not.toHaveBeenCalled();
    }
  );

  it("closes its owned transport on module teardown", () => {
    const transport = { close: vi.fn(), sendMail: vi.fn() };
    new PasswordResetMailer(transport, {
      adminSiteUrl: "https://admin.example.test/",
      sender: "no-reply@example.test"
    }).onModuleDestroy();
    expect(transport.close).toHaveBeenCalledOnce();
  });
});
