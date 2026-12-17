import { describe, expect, it } from "vitest";
import { buildMailConfig } from "./mail.config.js";

const smtpEnvironment = {
  ADMIN_SITE_URL: "https://admin.example.test",
  APP_ENV: "staging",
  MAIL_TRANSPORT: "smtp",
  SMTP_FROM: "no-reply@example.test",
  SMTP_HOST: "smtp.example.test",
  SMTP_PASSWORD: "secret",
  SMTP_PORT: 465,
  SMTP_TLS_MODE: "tls",
  SMTP_USERNAME: "mailer"
} as const;

describe("mail configuration", () => {
  it("keeps delivery disabled by default", () => {
    expect(buildMailConfig({ APP_ENV: "development", MAIL_TRANSPORT: "disabled" })).toEqual({
      transport: "disabled"
    });
  });

  it("creates bounded TLS-required transport options", () => {
    const config = buildMailConfig(smtpEnvironment);
    expect(config.transport).toBe("smtp");
    if (config.transport !== "smtp") throw new Error("Expected SMTP configuration.");
    expect(config).toMatchObject({
      adminSiteUrl: "https://admin.example.test/",
      sender: "no-reply@example.test",
      transport: "smtp",
      transportOptions: {
        auth: { pass: "secret", user: "mailer" },
        connectionTimeout: 5000,
        debug: false,
        disableFileAccess: true,
        disableUrlAccess: true,
        dnsTimeout: 5000,
        greetingTimeout: 5000,
        host: "smtp.example.test",
        logger: false,
        maxRecipients: 1,
        pool: false,
        secure: true,
        socketTimeout: 5000
      }
    });
    expect(config.transportOptions).not.toHaveProperty("tls.rejectUnauthorized");
  });

  it("requires STARTTLS without weakening certificate validation", () => {
    const config = buildMailConfig({
      ...smtpEnvironment,
      SMTP_PORT: 587,
      SMTP_TLS_MODE: "starttls"
    });
    if (config.transport !== "smtp") throw new Error("Expected SMTP configuration.");
    expect(config.transportOptions).toMatchObject({ secure: false, requireTLS: true });
    expect(config.transportOptions).not.toHaveProperty("ignoreTLS");
  });

  it.each([
    { APP_ENV: "production", SMTP_HOST: "mailpit" },
    { APP_ENV: "staging", SMTP_HOST: "smtp.example.test" },
    { APP_ENV: "staging", SMTP_HOST: "mailpit.example.test" }
  ])("rejects capture outside a private non-production target: %o", (override) => {
    expect(() =>
      buildMailConfig({
        ...smtpEnvironment,
        SMTP_PORT: 1025,
        SMTP_TLS_MODE: "capture",
        ...override
      })
    ).toThrow();
  });

  it("allows capture only for an exact trusted private host", () => {
    const config = buildMailConfig({
      ...smtpEnvironment,
      SMTP_HOST: "mailpit",
      SMTP_PASSWORD: undefined,
      SMTP_PORT: 1025,
      SMTP_TLS_MODE: "capture",
      SMTP_USERNAME: undefined
    });
    if (config.transport !== "smtp") throw new Error("Expected SMTP configuration.");
    expect(config.transportOptions).toMatchObject({ ignoreTLS: true, secure: false });
  });

  it("accepts the legacy local alias for trusted SMTP capture", () => {
    const config = buildMailConfig({
      ...smtpEnvironment,
      ADMIN_SITE_URL: "http://localhost:3001",
      APP_ENV: "local",
      SMTP_HOST: "mailpit",
      SMTP_PASSWORD: undefined,
      SMTP_PORT: 1025,
      SMTP_TLS_MODE: "capture",
      SMTP_USERNAME: undefined
    });

    if (config.transport !== "smtp") throw new Error("Expected SMTP configuration.");
    expect(config.adminSiteUrl).toBe("http://localhost:3001/");
    expect(config.transportOptions).toMatchObject({
      host: "mailpit",
      ignoreTLS: true,
      secure: false
    });
  });

  it("rejects unknown application environments during direct SMTP parsing", () => {
    expect(() => buildMailConfig({ ...smtpEnvironment, APP_ENV: "developmnt" })).toThrow();
  });

  it.each([
    { SMTP_USERNAME: "mailer", SMTP_PASSWORD: undefined },
    { SMTP_USERNAME: undefined, SMTP_PASSWORD: "secret" },
    { SMTP_HOST: "smtp.example.test\nBcc: attacker@example.test" },
    { SMTP_FROM: "sender@example.test\r\nBcc: attacker@example.test" },
    { ADMIN_SITE_URL: "https://user:pass@admin.example.test" },
    { ADMIN_SITE_URL: "https://admin.example.test/path" },
    { ADMIN_SITE_URL: "https://admin.example.test/?query=yes" },
    { ADMIN_SITE_URL: "file:///etc/passwd" }
  ])("rejects unsafe or incomplete SMTP configuration: %o", (override) => {
    expect(() => buildMailConfig({ ...smtpEnvironment, ...override })).toThrow();
  });

  it("permits localhost HTTP only outside staging and production", () => {
    expect(() =>
      buildMailConfig({
        ...smtpEnvironment,
        ADMIN_SITE_URL: "http://localhost:3001",
        APP_ENV: "development"
      })
    ).not.toThrow();
    expect(() =>
      buildMailConfig({ ...smtpEnvironment, ADMIN_SITE_URL: "http://localhost:3001" })
    ).toThrow();
  });
});
