import {
  CreateBucketCommand,
  DeleteBucketCommand,
  DeleteObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { S3MediaStorage } from "./s3-media-storage.js";

const integrationEnabled = process.env.RUN_MINIO_STORAGE_TESTS === "true";

function requiredEnvironment(key: string): string {
  const value = process.env[key]?.trim();
  if (!value) throw new Error(`${key} is required for the MinIO integration test.`);
  return value;
}

describe.skipIf(!integrationEnabled)("S3MediaStorage with MinIO", () => {
  it("stores, reads, replaces, and idempotently deletes a real object", async () => {
    const endpoint = requiredEnvironment("S3_ENDPOINT");
    const region = requiredEnvironment("S3_REGION");
    const bucket = requiredEnvironment("S3_BUCKET");
    const accessKeyId = requiredEnvironment("S3_ACCESS_KEY_ID");
    const secretAccessKey = requiredEnvironment("S3_SECRET_ACCESS_KEY");
    const publicBaseUrl = requiredEnvironment("S3_PUBLIC_BASE_URL");
    const client = new S3Client({
      endpoint,
      region,
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey }
    });
    const storage = new S3MediaStorage(
      {
        provider: "s3",
        endpoint,
        region,
        bucket,
        accessKeyId,
        secretAccessKey,
        publicBaseUrl,
        forcePathStyle: true
      },
      client
    );
    const storageKey = `integration/${randomUUID()}.txt`;

    try {
      await client.send(new CreateBucketCommand({ Bucket: bucket })).catch((error: unknown) => {
        const name = error instanceof Error ? error.name : "";
        if (name !== "BucketAlreadyOwnedByYou" && name !== "BucketAlreadyExists") throw error;
      });

      await storage.put({
        bytes: new TextEncoder().encode("first"),
        contentType: "text/plain",
        storageKey
      });
      await expect(storage.read(storageKey)).resolves.toEqual(new TextEncoder().encode("first"));

      await storage.put({
        bytes: new TextEncoder().encode("replacement"),
        contentType: "text/plain",
        storageKey
      });
      await expect(storage.read(storageKey)).resolves.toEqual(
        new TextEncoder().encode("replacement")
      );

      await storage.delete(storageKey);
      await storage.delete(storageKey);
    } finally {
      await client
        .send(new DeleteObjectCommand({ Bucket: bucket, Key: storageKey }))
        .catch(() => undefined);
      await client.send(new DeleteBucketCommand({ Bucket: bucket })).catch(() => undefined);
      client.destroy();
    }
  }, 30_000);
});
