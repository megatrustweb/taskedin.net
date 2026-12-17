import type { SMTPTransportOptions } from "nodemailer";
import { z } from "zod";
import { appEnvironmentSchema } from "./app-environment.js";

const trustedCaptureHosts = new Set(["mailpit", "localhost", "127.0.0.1", "::1"]);
const deployedEnvironments = new Set(["staging", "production"]);

const email = z
  .string()
  .email()
  .refine((value) => !/[\r\n]/u.test(value));
const host = z
  .string()
  .min(1)
  .refine((value) => !/[\r\n]/u.test(value));

export type MailConfig =
  | { transport: "disabled" }
  | {
      adminSiteUrl: string;
      sender: string;
      transport: "smtp";
      transportOptions: SMTPTransportOptions;
    };

export function buildMailConfig(environment: Record<string, unknown>): MailConfig {
  if (environment.MAIL_TRANSPORT !== "smtp") return { transport: "disabled" };

  const parsed = z
    .object({
      ADMIN_SITE_URL: z.string().url(),
      APP_ENV: appEnvironmentSchema,
      SMTP_FROM: email,
      SMTP_HOST: host,
      SMTP_PASSWORD: z.string().min(1).optional(),
      SMTP_PORT: z.coerce.number().int().min(1).max(65_535),
      SMTP_TLS_MODE: z.enum(["tls", "starttls", "capture"]),
      SMTP_USERNAME: z.string().min(1).optional()
    })
    .parse(environment);

  if (Boolean(parsed.SMTP_USERNAME) !== Boolean(parsed.SMTP_PASSWORD)) {
    throw new Error("SMTP username and password must be configured together.");
  }

  const adminOrigin = new URL(parsed.ADMIN_SITE_URL);
  const localhostHttp =
    adminOrigin.protocol === "http:" &&
    trustedCaptureHosts.has(adminOrigin.hostname) &&
    !deployedEnvironments.has(parsed.APP_ENV);
  if (adminOrigin.protocol !== "https:" && !localhostHttp) {
    throw new Error("ADMIN_SITE_URL must use HTTPS outside local development or test.");
  }
  if (
    adminOrigin.username ||
    adminOrigin.password ||
    adminOrigin.pathname !== "/" ||
    adminOrigin.search ||
    adminOrigin.hash
  ) {
    throw new Error("ADMIN_SITE_URL must be an absolute origin without credentials or a path.");
  }

  const capture = parsed.SMTP_TLS_MODE === "capture";
  if (capture && (parsed.APP_ENV === "production" || !trustedCaptureHosts.has(parsed.SMTP_HOST))) {
    throw new Error("SMTP capture is restricted to trusted private hosts outside production.");
  }

  const transportOptions: SMTPTransportOptions = {
    connectionTimeout: 5000,
    debug: false,
    disableFileAccess: true,
    disableUrlAccess: true,
    dnsTimeout: 5000,
    greetingTimeout: 5000,
    host: parsed.SMTP_HOST,
    logger: false,
    maxRecipients: 1,
    pool: false,
    port: parsed.SMTP_PORT,
    secure: parsed.SMTP_TLS_MODE === "tls",
    socketTimeout: 5000
  };
  if (parsed.SMTP_TLS_MODE === "starttls") transportOptions.requireTLS = true;
  if (capture) transportOptions.ignoreTLS = true;
  if (parsed.SMTP_USERNAME && parsed.SMTP_PASSWORD) {
    transportOptions.auth = { pass: parsed.SMTP_PASSWORD, user: parsed.SMTP_USERNAME };
  }

  return {
    adminSiteUrl: adminOrigin.toString(),
    sender: parsed.SMTP_FROM,
    transport: "smtp",
    transportOptions
  };
}
