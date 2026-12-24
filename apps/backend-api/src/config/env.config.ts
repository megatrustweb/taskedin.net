import { z } from "zod";
import { normalizeMediaPublicBaseUrl } from "@taskedin/media";
import { appEnvironmentSchema } from "./app-environment.js";
import { buildMailConfig } from "./mail.config.js";

const s3EnvironmentKeys = [
  "S3_ENDPOINT",
  "S3_REGION",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "S3_PUBLIC_BASE_URL"
] as const;

const optionalEnvironmentString = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.string().optional()
);
const optionalAdminOrigin = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z
    .string()
    .url()
    .refine((value) => {
      const url = new URL(value);
      return (
        (url.protocol === "https:" || url.protocol === "http:") &&
        !url.username &&
        !url.password &&
        url.pathname === "/" &&
        !url.search &&
        !url.hash
      );
    }, "Must be an absolute HTTP(S) origin without credentials or a path")
    .optional()
);
const optionalEnvironmentPort = z.preprocess(
  (value) => (value === "" ? undefined : value),
  z.coerce.number().int().min(1).max(65_535).optional()
);
const publicMediaBaseUrl = z
  .string()
  .refine((value) => normalizeMediaPublicBaseUrl(value) !== null, {
    message: "Must be an HTTP(S) URL or root-relative path"
  });

export const envSchema = z
  .object({
    NODE_ENV: z.string().default("development"),
    PUBLIC_REVALIDATION_ENABLED: z.enum(["true", "false"]).default("false"),
    PUBLIC_REVALIDATION_INTERNAL_URL: optionalEnvironmentString,
    PUBLIC_REVALIDATION_HMAC_SECRET: optionalEnvironmentString,
    APP_ENV: appEnvironmentSchema.default("development"),
    SWAGGER_ENABLED: z.enum(["true", "false"]).default("false"),
    MAIL_TRANSPORT: z.enum(["disabled", "smtp"]).default("disabled"),
    SMTP_TLS_MODE: z.enum(["tls", "starttls", "capture"]).default("starttls"),
    INTEGRATION_ENCRYPTION_KEY: z
      .string()
      .regex(/^[a-fA-F0-9]{64}$/)
      .optional(),
    ODOO_ALLOWED_ORIGINS: optionalEnvironmentString,
    ODOO_ADMIN_HOSTS_ENABLED: z.enum(["true", "false"]).optional(),
    SMTP_ALLOWED_HOSTS: optionalEnvironmentString,
    SMTP_HOST: optionalEnvironmentString,
    SMTP_PORT: optionalEnvironmentPort,
    SMTP_USERNAME: optionalEnvironmentString,
    SMTP_PASSWORD: optionalEnvironmentString,
    SMTP_FROM: optionalEnvironmentString,
    ADMIN_SITE_URL: optionalAdminOrigin,
    TRUST_PROXY_HOPS: z.enum(["0", "1"]).default("0"),
    PORT: z.coerce.number().default(4000),
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(16),
    MFA_ENCRYPTION_KEY: z.string().min(32).optional(),
    JWT_EXPIRES_IN: z.string().default("1h"),
    AUTH_REMEMBER_ME_DAYS: z.coerce.number().int().min(1).max(90).default(30),
    AUTH_LOGIN_SOURCE_LIMIT: z.coerce.number().int().min(1).max(100).default(10),
    AUTH_LOGIN_SOURCE_WINDOW_SECONDS: z.coerce.number().int().min(1).max(3600).default(60),
    AUTH_LOGIN_SOURCE_BLOCK_SECONDS: z.coerce.number().int().min(1).max(3600).default(60),
    AUTH_LOGIN_ACCOUNT_FAILURE_LIMIT: z.coerce.number().int().min(1).max(20).default(5),
    AUTH_LOGIN_ACCOUNT_WINDOW_SECONDS: z.coerce.number().int().min(60).max(86_400).default(900),
    AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_1_SECONDS: z.coerce
      .number()
      .int()
      .min(1)
      .max(86_400)
      .default(60),
    AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_2_SECONDS: z.coerce
      .number()
      .int()
      .min(1)
      .max(86_400)
      .default(300),
    AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_3_SECONDS: z.coerce
      .number()
      .int()
      .min(1)
      .max(86_400)
      .default(900),
    AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_4_SECONDS: z.coerce
      .number()
      .int()
      .min(1)
      .max(86_400)
      .default(1800),
    AUTH_LOGIN_SPRAY_DISTINCT_ACCOUNTS: z.coerce.number().int().min(2).max(1000).default(20),
    AUTH_LOGIN_SPRAY_WINDOW_SECONDS: z.coerce.number().int().min(60).max(86_400).default(600),
    PASSWORD_RESET_TOKEN_TTL_MINUTES: z.coerce.number().int().min(1).max(1440).default(30),
    PASSWORD_RESET_TOKEN_SECRET: z.string().min(32),
    AUTH_PASSWORD_RESET_SOURCE_LIMIT: z.coerce.number().int().min(1).max(100).default(5),
    AUTH_PASSWORD_RESET_SOURCE_WINDOW_SECONDS: z.coerce
      .number()
      .int()
      .min(1)
      .max(3600)
      .default(300),
    AUTH_PASSWORD_RESET_ACCOUNT_LIMIT: z.coerce.number().int().min(1).max(20).default(3),
    AUTH_PASSWORD_RESET_ACCOUNT_WINDOW_SECONDS: z.coerce
      .number()
      .int()
      .min(60)
      .max(86_400)
      .default(900),
    AUTH_PASSWORD_RESET_RESPONSE_FLOOR_MS: z.coerce.number().int().min(0).max(5_000).default(300),
    AUTH_PASSWORD_RESET_RESPONSE_JITTER_MS: z.coerce.number().int().min(0).max(1_000).default(100),
    RATE_LIMIT_TTL: z.coerce.number().int().min(1).max(3600).default(60),
    RATE_LIMIT_LIMIT: z.coerce.number().int().min(1).max(100_000).default(100),
    APP_DOWNLOAD_BACKEND_RATE_LIMIT_TTL: z.coerce.number().int().min(1).max(3600).default(60),
    APP_DOWNLOAD_BACKEND_RATE_LIMIT_LIMIT: z.coerce
      .number()
      .int()
      .min(1)
      .max(100_000)
      .default(1000),
    PUBLIC_FORM_RATE_LIMIT_TTL: z.coerce.number().int().min(1).max(3600).default(60),
    PUBLIC_FORM_RATE_LIMIT_LIMIT: z.coerce.number().int().min(1).max(10_000).default(10),
    CORS_ORIGINS: z.string().default("http://localhost:3001"),
    DEFAULT_LANGUAGE: z.enum(["ar", "en"]).default("ar"),
    REDIS_URL: z.string().optional(),
    QUEUE_PREFIX: z.string().optional(),
    STORAGE_PROVIDER: z.enum(["local", "s3"]).default("local"),
    MEDIA_LOCAL_UPLOAD_DIR: z.string().optional(),
    MEDIA_LOCAL_PUBLIC_PREFIX: z.string().default("/uploads"),
    MEDIA_UPLOAD_TEMP_DIR: optionalEnvironmentString,
    MEDIA_UPLOAD_TEMP_MAX_AGE_SECONDS: z.coerce.number().int().min(60).max(86_400).default(3_600),
    S3_ENDPOINT: z.string().url().optional(),
    S3_REGION: z.string().optional(),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    S3_PUBLIC_BASE_URL: publicMediaBaseUrl.optional(),
    S3_FORCE_PATH_STYLE: z.enum(["true", "false"]).default("false"),
    ODOO_SIMULATION_ENABLED: z.enum(["true", "false"]).default("false"),
    ODOO_SYNC_ENABLED: z.string().optional(),
    ODOO_SYNC_MAX_ATTEMPTS: z.coerce.number().default(3),
    ODOO_SYNC_BACKOFF_MS: z.coerce.number().default(30_000),
    CAPTCHA_ENABLED: z.enum(["true", "false"]).default("false"),
    CAPTCHA_PROVIDER: z.enum(["turnstile"]).default("turnstile"),
    CAPTCHA_SECRET_KEY: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.string().trim().min(20).max(200).optional()
    ),
    CAPTCHA_SITE_KEY: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z.string().trim().min(10).max(100).optional()
    ),
    CAPTCHA_HOSTNAME: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z
        .string()
        .trim()
        .min(1)
        .max(253)
        .regex(
          /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i
        )
        .optional()
    ),
    CAPTCHA_ACTION: z.preprocess(
      (value) => (value === "" ? undefined : value),
      z
        .string()
        .trim()
        .min(1)
        .max(100)
        .regex(/^[a-zA-Z0-9_-]+$/)
        .optional()
    ),
    CAPTCHA_VERIFY_TIMEOUT_MS: z.coerce.number().int().min(500).max(10_000).default(3_000)
  })
  .superRefine((environment, context) => {
    if (
      environment.ODOO_SIMULATION_ENABLED === "true" &&
      (environment.NODE_ENV === "production" ||
        !["development", "test"].includes(environment.APP_ENV) ||
        environment.ODOO_SYNC_ENABLED === "true")
    ) {
      context.addIssue({
        code: "custom",
        path: ["ODOO_SIMULATION_ENABLED"],
        message: "Odoo simulation requires isolated local development or test mode."
      });
    }
    if (environment.PUBLIC_REVALIDATION_ENABLED === "true") {
      let validUrl = false;
      try {
        const url = new URL(environment.PUBLIC_REVALIDATION_INTERNAL_URL ?? "");
        validUrl =
          ["http:", "https:"].includes(url.protocol) &&
          !url.username &&
          !url.password &&
          !url.search &&
          !url.hash &&
          url.pathname === "/api/internal/public-revalidate";
      } catch {
        /* Fail closed. */
      }
      if (!validUrl)
        context.addIssue({
          code: "custom",
          message: "Enabled public revalidation requires its fixed internal HTTP(S) callback URL.",
          path: ["PUBLIC_REVALIDATION_INTERNAL_URL"]
        });
      if (!/^[a-f0-9]{64,128}$/i.test(environment.PUBLIC_REVALIDATION_HMAC_SECRET ?? ""))
        context.addIssue({
          code: "custom",
          message:
            "Public revalidation requires a random secret of at least 32 bytes encoded as hex.",
          path: ["PUBLIC_REVALIDATION_HMAC_SECRET"]
        });
    }
    const cooldowns = [
      environment.AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_1_SECONDS,
      environment.AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_2_SECONDS,
      environment.AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_3_SECONDS,
      environment.AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_4_SECONDS
    ];
    if (cooldowns.some((cooldown, index) => index > 0 && cooldown < cooldowns[index - 1]!)) {
      context.addIssue({
        code: "custom",
        message: "Login account cooldown stages must be monotonically increasing.",
        path: ["AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_2_SECONDS"]
      });
    }
    if (
      (environment.APP_ENV === "staging" || environment.APP_ENV === "production") &&
      !environment.REDIS_URL?.trim()
    ) {
      context.addIssue({
        code: "custom",
        message: "REDIS_URL is required for deployed login protection.",
        path: ["REDIS_URL"]
      });
    }
    if (
      (environment.APP_ENV === "staging" || environment.APP_ENV === "production") &&
      !environment.ADMIN_SITE_URL?.trim()
    ) {
      context.addIssue({
        code: "custom",
        message: "ADMIN_SITE_URL is required for deployed logout origin protection.",
        path: ["ADMIN_SITE_URL"]
      });
    }
    if (
      (environment.APP_ENV === "staging" || environment.APP_ENV === "production") &&
      environment.SWAGGER_ENABLED === "true"
    ) {
      context.addIssue({
        code: "custom",
        message: "Swagger cannot be enabled in deployed environments.",
        path: ["SWAGGER_ENABLED"]
      });
    }
    if (environment.CAPTCHA_ENABLED === "true") {
      for (const key of [
        "CAPTCHA_SECRET_KEY",
        "CAPTCHA_SITE_KEY",
        "CAPTCHA_HOSTNAME",
        "CAPTCHA_ACTION"
      ] as const) {
        if (environment[key]?.trim()) continue;
        context.addIssue({
          code: "custom",
          message: `${key} is required when CAPTCHA_ENABLED=true.`,
          path: [key]
        });
      }
    }
    if (environment.STORAGE_PROVIDER === "s3") {
      for (const key of s3EnvironmentKeys) {
        if (environment[key]?.trim()) continue;
        context.addIssue({
          code: "custom",
          message: `${key} is required when STORAGE_PROVIDER=s3.`,
          path: [key]
        });
      }
    }
    if (environment.MAIL_TRANSPORT === "smtp") {
      try {
        buildMailConfig(environment);
      } catch (error) {
        context.addIssue({
          code: "custom",
          message: error instanceof Error ? error.message : "Invalid mail configuration.",
          path: ["MAIL_TRANSPORT"]
        });
      }
    }
  });

export function loadConfig() {
  return {
    app: {
      nodeEnv: process.env.NODE_ENV ?? "development"
    }
  };
}
