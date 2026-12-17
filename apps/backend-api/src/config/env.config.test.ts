import { describe, expect, it } from "vitest";
import { envSchema } from "./env.config.js";

const requiredEnvironment = {
  DATABASE_URL: "postgresql://taskedin:secret@localhost:5432/taskedin",
  JWT_SECRET: "1234567890abcdef",
  PASSWORD_RESET_TOKEN_SECRET: "a-password-reset-secret-with-at-least-32-characters"
};

describe("Odoo simulation environment", () => {
  it("is opt-in and rejects a live flag or a deployed runtime", () => {
    expect(envSchema.parse(requiredEnvironment).ODOO_SIMULATION_ENABLED).toBe("false");
    const config = {
      ...requiredEnvironment,
      APP_ENV: "local",
      NODE_ENV: "development",
      ODOO_SIMULATION_ENABLED: "true"
    };
    expect(envSchema.safeParse(config).success).toBe(true);
    for (const patch of [
      { APP_ENV: "production" },
      { APP_ENV: "staging" },
      { NODE_ENV: "production" },
      { ODOO_SYNC_ENABLED: "true" },
      { ODOO_SIMULATION_ENABLED: "yes" }
    ]) {
      const result = envSchema.safeParse({ ...config, ...patch });
      expect(
        result.error?.issues.some((issue) => issue.path[0] === "ODOO_SIMULATION_ENABLED")
      ).toBe(true);
    }
  });
});

describe("public revalidation environment", () => {
  it("defaults off and requires an internal callback and random hex secret when enabled", () => {
    expect(envSchema.parse(requiredEnvironment).PUBLIC_REVALIDATION_ENABLED).toBe("false");
    expect(
      envSchema.safeParse({ ...requiredEnvironment, PUBLIC_REVALIDATION_ENABLED: "true" }).success
    ).toBe(false);
    const config = {
      ...requiredEnvironment,
      PUBLIC_REVALIDATION_ENABLED: "true",
      PUBLIC_REVALIDATION_INTERNAL_URL: "http://public-website:3000/api/internal/public-revalidate",
      PUBLIC_REVALIDATION_HMAC_SECRET: "a".repeat(64)
    };
    expect(envSchema.safeParse(config).success).toBe(true);
    for (const url of [
      "https://user:pass@public.test/api/internal/public-revalidate",
      "https://public.test/elsewhere",
      "https://public.test/api/internal/public-revalidate?x=1"
    ])
      expect(
        envSchema.safeParse({ ...config, PUBLIC_REVALIDATION_INTERNAL_URL: url }).success
      ).toBe(false);
  });
});

describe("password reset environment", () => {
  it("requires a dedicated strong token secret", () => {
    const withoutSecret: Record<string, string> = { ...requiredEnvironment };
    delete withoutSecret.PASSWORD_RESET_TOKEN_SECRET;
    expect(envSchema.safeParse(withoutSecret).success).toBe(false);
    expect(
      envSchema.safeParse({ ...withoutSecret, PASSWORD_RESET_TOKEN_SECRET: "too-short" }).success
    ).toBe(false);
  });

  it.each([
    ["PASSWORD_RESET_TOKEN_TTL_MINUTES", "0"],
    ["PASSWORD_RESET_TOKEN_TTL_MINUTES", "1441"],
    ["AUTH_PASSWORD_RESET_SOURCE_LIMIT", "0"],
    ["AUTH_PASSWORD_RESET_SOURCE_WINDOW_SECONDS", "3601"],
    ["AUTH_PASSWORD_RESET_ACCOUNT_LIMIT", "21"],
    ["AUTH_PASSWORD_RESET_ACCOUNT_WINDOW_SECONDS", "59"],
    ["AUTH_PASSWORD_RESET_RESPONSE_FLOOR_MS", "5001"],
    ["AUTH_PASSWORD_RESET_RESPONSE_JITTER_MS", "1001"]
  ] as const)("rejects unsafe password reset setting %s=%s", (key, value) => {
    expect(envSchema.safeParse({ ...requiredEnvironment, [key]: value }).success).toBe(false);
  });
});

describe("OpenAPI environment", () => {
  it("keeps Swagger disabled by default", () => {
    expect(envSchema.parse(requiredEnvironment).SWAGGER_ENABLED).toBe("false");
  });

  it.each(["development", "test"] as const)("allows explicit %s enablement", (APP_ENV) => {
    expect(
      envSchema.safeParse({ ...requiredEnvironment, APP_ENV, SWAGGER_ENABLED: "true" }).success
    ).toBe(true);
  });

  it.each(["staging", "production"] as const)("rejects deployed %s enablement", (APP_ENV) => {
    expect(
      envSchema.safeParse({
        ...requiredEnvironment,
        ADMIN_SITE_URL: "https://admin.example.test",
        APP_ENV,
        REDIS_URL: "redis://private-redis:6379",
        SWAGGER_ENABLED: "true"
      }).success
    ).toBe(false);
  });
});

describe("CAPTCHA environment", () => {
  const completeCaptcha = {
    CAPTCHA_ACTION: "service_request",
    CAPTCHA_ENABLED: "true",
    CAPTCHA_HOSTNAME: "www.taskedin.example",
    CAPTCHA_PROVIDER: "turnstile",
    CAPTCHA_SECRET_KEY: "a-turnstile-secret-with-enough-entropy",
    CAPTCHA_SITE_KEY: "1x00000000000000000000AA"
  };

  it("keeps CAPTCHA disabled by default", () => {
    expect(envSchema.parse(requiredEnvironment)).toMatchObject({
      CAPTCHA_ENABLED: "false",
      CAPTCHA_PROVIDER: "turnstile"
    });
  });

  it.each([
    "CAPTCHA_ACTION",
    "CAPTCHA_HOSTNAME",
    "CAPTCHA_SECRET_KEY",
    "CAPTCHA_SITE_KEY"
  ] as const)("rejects enabled CAPTCHA without %s", (key) => {
    const environment: Record<string, string> = { ...requiredEnvironment, ...completeCaptcha };
    delete environment[key];

    expect(envSchema.safeParse(environment).success).toBe(false);
  });

  it("accepts a complete Turnstile configuration", () => {
    expect(envSchema.safeParse({ ...requiredEnvironment, ...completeCaptcha }).success).toBe(true);
  });

  it.each(["0", "499", "10001"])("rejects unsafe CAPTCHA timeout %s", (timeout) => {
    expect(
      envSchema.safeParse({
        ...requiredEnvironment,
        ...completeCaptcha,
        CAPTCHA_VERIFY_TIMEOUT_MS: timeout
      }).success
    ).toBe(false);
  });
});

describe("backend environment media storage validation", () => {
  it("defaults mail transport and TLS policy without enabling delivery", () => {
    expect(envSchema.parse(requiredEnvironment)).toMatchObject({
      APP_ENV: "development",
      MAIL_TRANSPORT: "disabled",
      SMTP_TLS_MODE: "starttls"
    });
  });

  it("normalizes the documented legacy local application environment", () => {
    expect(envSchema.parse({ ...requiredEnvironment, APP_ENV: "local" }).APP_ENV).toBe(
      "development"
    );
  });

  it("rejects unknown application environments", () => {
    expect(envSchema.safeParse({ ...requiredEnvironment, APP_ENV: "developmnt" }).success).toBe(
      false
    );
  });

  it("accepts blank optional SMTP placeholders while mail delivery is disabled", () => {
    expect(
      envSchema.safeParse({
        ...requiredEnvironment,
        MAIL_TRANSPORT: "disabled",
        SMTP_FROM: "",
        SMTP_HOST: "",
        SMTP_PASSWORD: "",
        SMTP_PORT: "",
        SMTP_USERNAME: ""
      }).success
    ).toBe(true);
  });
  it("defaults proxy trust to disabled and accepts the single controlled hop", () => {
    expect(envSchema.parse(requiredEnvironment).TRUST_PROXY_HOPS).toBe("0");
    expect(
      envSchema.parse({ ...requiredEnvironment, TRUST_PROXY_HOPS: "1" }).TRUST_PROXY_HOPS
    ).toBe("1");
  });

  it.each(["true", "2", "1.5", "127.0.0.1"])(
    "rejects unsupported proxy trust value %s",
    (TRUST_PROXY_HOPS) => {
      expect(envSchema.safeParse({ ...requiredEnvironment, TRUST_PROXY_HOPS }).success).toBe(false);
    }
  );

  it("defaults the app-download backend safety ceiling", () => {
    expect(envSchema.parse(requiredEnvironment)).toMatchObject({
      APP_DOWNLOAD_BACKEND_RATE_LIMIT_LIMIT: 1000,
      APP_DOWNLOAD_BACKEND_RATE_LIMIT_TTL: 60
    });
  });

  it("defaults the validated shared API and public-form limits", () => {
    expect(envSchema.parse(requiredEnvironment)).toMatchObject({
      PUBLIC_FORM_RATE_LIMIT_LIMIT: 10,
      PUBLIC_FORM_RATE_LIMIT_TTL: 60,
      RATE_LIMIT_LIMIT: 100,
      RATE_LIMIT_TTL: 60
    });
  });

  it.each([
    ["RATE_LIMIT_LIMIT", "0"],
    ["RATE_LIMIT_LIMIT", "100001"],
    ["RATE_LIMIT_TTL", "0"],
    ["RATE_LIMIT_TTL", "3601"],
    ["PUBLIC_FORM_RATE_LIMIT_LIMIT", "0"],
    ["PUBLIC_FORM_RATE_LIMIT_LIMIT", "10001"],
    ["PUBLIC_FORM_RATE_LIMIT_TTL", "0"],
    ["PUBLIC_FORM_RATE_LIMIT_TTL", "3601"]
  ] as const)("rejects unsafe shared throttle %s value %s", (key, value) => {
    expect(envSchema.safeParse({ ...requiredEnvironment, [key]: value }).success).toBe(false);
  });

  it("defaults the approved staff login protection policy", () => {
    expect(envSchema.parse(requiredEnvironment)).toMatchObject({
      AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_1_SECONDS: 60,
      AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_2_SECONDS: 300,
      AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_3_SECONDS: 900,
      AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_4_SECONDS: 1800,
      AUTH_LOGIN_ACCOUNT_FAILURE_LIMIT: 5,
      AUTH_LOGIN_ACCOUNT_WINDOW_SECONDS: 900,
      AUTH_LOGIN_SOURCE_BLOCK_SECONDS: 60,
      AUTH_LOGIN_SOURCE_LIMIT: 10,
      AUTH_LOGIN_SOURCE_WINDOW_SECONDS: 60,
      AUTH_LOGIN_SPRAY_DISTINCT_ACCOUNTS: 20,
      AUTH_LOGIN_SPRAY_WINDOW_SECONDS: 600
    });
  });

  it.each([
    ["AUTH_LOGIN_SOURCE_LIMIT", "0"],
    ["AUTH_LOGIN_SOURCE_LIMIT", "101"],
    ["AUTH_LOGIN_SOURCE_WINDOW_SECONDS", "0"],
    ["AUTH_LOGIN_SOURCE_BLOCK_SECONDS", "3601"],
    ["AUTH_LOGIN_ACCOUNT_FAILURE_LIMIT", "21"],
    ["AUTH_LOGIN_ACCOUNT_WINDOW_SECONDS", "59"],
    ["AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_1_SECONDS", "0"],
    ["AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_4_SECONDS", "86401"],
    ["AUTH_LOGIN_SPRAY_DISTINCT_ACCOUNTS", "1"],
    ["AUTH_LOGIN_SPRAY_WINDOW_SECONDS", "86401"]
  ] as const)("rejects unsafe %s value %s", (key, value) => {
    expect(envSchema.safeParse({ ...requiredEnvironment, [key]: value }).success).toBe(false);
  });

  it("requires monotonically increasing account cooldown stages", () => {
    expect(
      envSchema.safeParse({
        ...requiredEnvironment,
        AUTH_LOGIN_ACCOUNT_BLOCK_STAGE_2_SECONDS: "30"
      }).success
    ).toBe(false);
  });

  it.each(["staging", "production"] as const)(
    "requires Redis for deployed %s login protection",
    (APP_ENV) => {
      expect(envSchema.safeParse({ ...requiredEnvironment, APP_ENV }).success).toBe(false);
      expect(
        envSchema.safeParse({
          ...requiredEnvironment,
          ADMIN_SITE_URL: "https://admin.example.test",
          APP_ENV,
          REDIS_URL: "redis://private-redis:6379"
        }).success
      ).toBe(true);
    }
  );

  it.each(["staging", "production"] as const)(
    "requires an exact Admin origin for deployed %s logout protection",
    (APP_ENV) => {
      expect(
        envSchema.safeParse({
          ...requiredEnvironment,
          APP_ENV,
          REDIS_URL: "redis://private-redis:6379"
        }).success
      ).toBe(false);
    }
  );

  it.each([
    "https://user:pass@admin.example.test",
    "https://admin.example.test/path",
    "https://admin.example.test/?query=yes",
    "file:///etc/passwd"
  ])("rejects unsafe ADMIN_SITE_URL origin %s", (ADMIN_SITE_URL) => {
    expect(envSchema.safeParse({ ...requiredEnvironment, ADMIN_SITE_URL }).success).toBe(false);
  });

  it.each([
    ["APP_DOWNLOAD_BACKEND_RATE_LIMIT_LIMIT", "0"],
    ["APP_DOWNLOAD_BACKEND_RATE_LIMIT_LIMIT", "1.5"],
    ["APP_DOWNLOAD_BACKEND_RATE_LIMIT_LIMIT", "100001"],
    ["APP_DOWNLOAD_BACKEND_RATE_LIMIT_TTL", "0"],
    ["APP_DOWNLOAD_BACKEND_RATE_LIMIT_TTL", "3601"]
  ] as const)("rejects unsafe %s value %s", (key, value) => {
    expect(envSchema.safeParse({ ...requiredEnvironment, [key]: value }).success).toBe(false);
  });

  it("defaults to local media storage", () => {
    expect(envSchema.parse(requiredEnvironment)).toMatchObject({
      MEDIA_UPLOAD_TEMP_MAX_AGE_SECONDS: 3600,
      MEDIA_LOCAL_PUBLIC_PREFIX: "/uploads",
      STORAGE_PROVIDER: "local"
    });
  });

  it.each(["0", "59", "86401"])("rejects unsafe media temp max age %s", (value) => {
    expect(
      envSchema.safeParse({
        ...requiredEnvironment,
        MEDIA_UPLOAD_TEMP_MAX_AGE_SECONDS: value
      }).success
    ).toBe(false);
  });

  it("reports every missing S3 setting when S3 storage is selected", () => {
    const result = envSchema.safeParse({
      ...requiredEnvironment,
      STORAGE_PROVIDER: "s3"
    });

    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.error.issues.map((issue) => issue.path.join("."))).toEqual([
      "S3_ENDPOINT",
      "S3_REGION",
      "S3_BUCKET",
      "S3_ACCESS_KEY_ID",
      "S3_SECRET_ACCESS_KEY",
      "S3_PUBLIC_BASE_URL"
    ]);
  });

  it("accepts complete DigitalOcean Spaces configuration", () => {
    expect(
      envSchema.parse({
        ...requiredEnvironment,
        S3_ACCESS_KEY_ID: "access",
        S3_BUCKET: "taskedin-staging-media",
        S3_ENDPOINT: "https://fra1.digitaloceanspaces.com",
        S3_FORCE_PATH_STYLE: "false",
        S3_PUBLIC_BASE_URL: "https://taskedin-staging-media.fra1.digitaloceanspaces.com",
        S3_REGION: "fra1",
        S3_SECRET_ACCESS_KEY: "secret",
        STORAGE_PROVIDER: "s3"
      })
    ).toMatchObject({
      S3_FORCE_PATH_STYLE: "false",
      STORAGE_PROVIDER: "s3"
    });
  });

  it("accepts a root-relative S3 public base behind a same-origin media proxy", () => {
    expect(
      envSchema.parse({
        ...requiredEnvironment,
        S3_ACCESS_KEY_ID: "access",
        S3_BUCKET: "taskedin-dev",
        S3_ENDPOINT: "http://localhost:9000",
        S3_FORCE_PATH_STYLE: "true",
        S3_PUBLIC_BASE_URL: "/uploads",
        S3_REGION: "us-east-1",
        S3_SECRET_ACCESS_KEY: "secret",
        STORAGE_PROVIDER: "s3"
      })
    ).toMatchObject({
      S3_PUBLIC_BASE_URL: "/uploads",
      STORAGE_PROVIDER: "s3"
    });
  });

  it.each(["/../private", "/uploads/%2e%2e/private", "/uploads/%252e%252e/private"])(
    "rejects an unsafe root-relative S3 public base: %s",
    (S3_PUBLIC_BASE_URL) => {
      expect(
        envSchema.safeParse({
          ...requiredEnvironment,
          S3_ACCESS_KEY_ID: "access",
          S3_BUCKET: "taskedin-dev",
          S3_ENDPOINT: "http://localhost:9000",
          S3_PUBLIC_BASE_URL,
          S3_REGION: "us-east-1",
          S3_SECRET_ACCESS_KEY: "secret",
          STORAGE_PROVIDER: "s3"
        }).success
      ).toBe(false);
    }
  );
});
