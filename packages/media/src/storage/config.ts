import { isAbsolute, resolve } from "node:path";
import type { MediaStorageConfig, S3MediaStorageConfig } from "./types.js";
import { normalizeMediaPublicBaseUrl } from "./public-base-url.js";

interface LoadMediaStorageConfigOptions {
  environment: Readonly<Record<string, string | undefined>>;
  repositoryRoot: string;
}

const requiredS3Keys = [
  "S3_ENDPOINT",
  "S3_REGION",
  "S3_BUCKET",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "S3_PUBLIC_BASE_URL"
] as const;

function requireHttpUrl(key: string, value: string): string {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${key} must be a valid HTTP or HTTPS URL.`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`${key} must be a valid HTTP or HTTPS URL.`);
  }
  return value.replace(/\/+$/, "");
}

function requirePublicBaseUrl(key: string, value: string): string {
  const normalized = normalizeMediaPublicBaseUrl(value);
  if (normalized !== null) return normalized;
  throw new Error(`${key} must be a valid HTTP(S) URL or root-relative path.`);
}

function parseForcePathStyle(value: string | undefined): boolean {
  if (value === undefined || value.trim() === "") return false;
  if (/^true$/i.test(value.trim())) return true;
  if (/^false$/i.test(value.trim())) return false;
  throw new Error("S3_FORCE_PATH_STYLE must be true or false.");
}

export function loadMediaStorageConfig({
  environment,
  repositoryRoot
}: LoadMediaStorageConfigOptions): MediaStorageConfig {
  const provider = (environment.STORAGE_PROVIDER ?? "local").trim().toLowerCase();

  if (provider === "local") {
    const configuredRoot = environment.MEDIA_LOCAL_UPLOAD_DIR?.trim() || "uploads";
    return {
      provider: "local",
      rootDirectory: isAbsolute(configuredRoot)
        ? resolve(configuredRoot)
        : resolve(repositoryRoot, configuredRoot),
      publicPrefix: environment.MEDIA_LOCAL_PUBLIC_PREFIX?.trim() || "/uploads"
    };
  }

  if (provider !== "s3") {
    throw new Error("STORAGE_PROVIDER must be either local or s3.");
  }

  const missingKeys = requiredS3Keys.filter((key) => !environment[key]?.trim());
  if (missingKeys.length > 0) {
    throw new Error(`Missing S3 media storage environment variables: ${missingKeys.join(", ")}`);
  }

  const config: S3MediaStorageConfig = {
    provider: "s3",
    endpoint: requireHttpUrl("S3_ENDPOINT", environment.S3_ENDPOINT as string),
    region: (environment.S3_REGION as string).trim(),
    bucket: (environment.S3_BUCKET as string).trim(),
    accessKeyId: (environment.S3_ACCESS_KEY_ID as string).trim(),
    secretAccessKey: (environment.S3_SECRET_ACCESS_KEY as string).trim(),
    publicBaseUrl: requirePublicBaseUrl(
      "S3_PUBLIC_BASE_URL",
      environment.S3_PUBLIC_BASE_URL as string
    ),
    forcePathStyle: parseForcePathStyle(environment.S3_FORCE_PATH_STYLE)
  };

  return config;
}
