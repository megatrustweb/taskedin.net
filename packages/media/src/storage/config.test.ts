import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { loadMediaStorageConfig } from "./config.js";
import { createMediaStorage } from "./factory.js";
import { LocalMediaStorage } from "./local-media-storage.js";
import { S3MediaStorage } from "./s3-media-storage.js";

describe("loadMediaStorageConfig", () => {
  it("defaults local storage beneath the repository root", () => {
    expect(
      loadMediaStorageConfig({
        environment: {},
        repositoryRoot: "C:/taskedin"
      })
    ).toEqual({
      provider: "local",
      publicPrefix: "/uploads",
      rootDirectory: resolve("C:/taskedin", "uploads")
    });
  });

  it("resolves a configured relative local directory from the repository root", () => {
    expect(
      loadMediaStorageConfig({
        environment: {
          MEDIA_LOCAL_PUBLIC_PREFIX: "/media-files/",
          MEDIA_LOCAL_UPLOAD_DIR: "runtime/uploads",
          STORAGE_PROVIDER: "local"
        },
        repositoryRoot: "C:/taskedin"
      })
    ).toEqual({
      provider: "local",
      publicPrefix: "/media-files/",
      rootDirectory: resolve("C:/taskedin", "runtime/uploads")
    });
  });

  it("rejects incomplete S3 configuration with the missing key names", () => {
    expect(() =>
      loadMediaStorageConfig({
        environment: { STORAGE_PROVIDER: "s3" },
        repositoryRoot: "C:/taskedin"
      })
    ).toThrow(
      "Missing S3 media storage environment variables: S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_PUBLIC_BASE_URL"
    );
  });

  it("returns complete S3-compatible configuration", () => {
    expect(
      loadMediaStorageConfig({
        environment: {
          S3_ACCESS_KEY_ID: "access",
          S3_BUCKET: "taskedin-staging-media",
          S3_ENDPOINT: "https://fra1.digitaloceanspaces.com",
          S3_FORCE_PATH_STYLE: "false",
          S3_PUBLIC_BASE_URL: "https://taskedin-staging-media.fra1.digitaloceanspaces.com/",
          S3_REGION: "fra1",
          S3_SECRET_ACCESS_KEY: "secret",
          STORAGE_PROVIDER: "s3"
        },
        repositoryRoot: "C:/taskedin"
      })
    ).toEqual({
      accessKeyId: "access",
      bucket: "taskedin-staging-media",
      endpoint: "https://fra1.digitaloceanspaces.com",
      forcePathStyle: false,
      provider: "s3",
      publicBaseUrl: "https://taskedin-staging-media.fra1.digitaloceanspaces.com",
      region: "fra1",
      secretAccessKey: "secret"
    });
  });

  it("accepts a root-relative S3 public base for same-origin delivery", () => {
    expect(
      loadMediaStorageConfig({
        environment: {
          S3_ACCESS_KEY_ID: "access",
          S3_BUCKET: "taskedin-dev",
          S3_ENDPOINT: "http://localhost:9000",
          S3_FORCE_PATH_STYLE: "true",
          S3_PUBLIC_BASE_URL: "/uploads/",
          S3_REGION: "us-east-1",
          S3_SECRET_ACCESS_KEY: "secret",
          STORAGE_PROVIDER: "s3"
        },
        repositoryRoot: "C:/taskedin"
      })
    ).toMatchObject({
      endpoint: "http://localhost:9000",
      publicBaseUrl: "/uploads",
      provider: "s3"
    });
  });

  it.each(["/../private", "/uploads/%2e%2e/private", "/uploads/%252e%252e/private"])(
    "rejects an unsafe root-relative S3 public base: %s",
    (publicBaseUrl) => {
      expect(() =>
        loadMediaStorageConfig({
          environment: {
            S3_ACCESS_KEY_ID: "access",
            S3_BUCKET: "taskedin-dev",
            S3_ENDPOINT: "http://localhost:9000",
            S3_PUBLIC_BASE_URL: publicBaseUrl,
            S3_REGION: "us-east-1",
            S3_SECRET_ACCESS_KEY: "secret",
            STORAGE_PROVIDER: "s3"
          },
          repositoryRoot: "C:/taskedin"
        })
      ).toThrow(/root-relative path/i);
    }
  );

  it("rejects invalid provider and boolean values", () => {
    expect(() =>
      loadMediaStorageConfig({
        environment: { STORAGE_PROVIDER: "azure" },
        repositoryRoot: "C:/taskedin"
      })
    ).toThrow("STORAGE_PROVIDER must be either local or s3.");

    expect(() =>
      loadMediaStorageConfig({
        environment: {
          S3_ACCESS_KEY_ID: "access",
          S3_BUCKET: "bucket",
          S3_ENDPOINT: "http://localhost:9000",
          S3_FORCE_PATH_STYLE: "sometimes",
          S3_PUBLIC_BASE_URL: "http://localhost:9000/bucket",
          S3_REGION: "us-east-1",
          S3_SECRET_ACCESS_KEY: "secret",
          STORAGE_PROVIDER: "s3"
        },
        repositoryRoot: "C:/taskedin"
      })
    ).toThrow("S3_FORCE_PATH_STYLE must be true or false.");
  });
});

describe("createMediaStorage", () => {
  it("creates the provider selected by the environment", () => {
    expect(
      createMediaStorage({
        environment: { STORAGE_PROVIDER: "local" },
        repositoryRoot: "C:/taskedin"
      })
    ).toBeInstanceOf(LocalMediaStorage);

    expect(
      createMediaStorage({
        environment: {
          S3_ACCESS_KEY_ID: "access",
          S3_BUCKET: "taskedin-staging-media",
          S3_ENDPOINT: "https://fra1.digitaloceanspaces.com",
          S3_PUBLIC_BASE_URL: "https://taskedin-staging-media.fra1.digitaloceanspaces.com",
          S3_REGION: "fra1",
          S3_SECRET_ACCESS_KEY: "secret",
          STORAGE_PROVIDER: "s3"
        },
        repositoryRoot: "C:/taskedin"
      })
    ).toBeInstanceOf(S3MediaStorage);
  });
});
