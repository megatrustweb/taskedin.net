import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client
} from "@aws-sdk/client-s3";
import { encodeMediaStorageKey, normalizeMediaStorageKey } from "./local-media-storage.js";
import type {
  MediaStorage,
  PutMediaObjectInput,
  S3MediaStorageConfig,
  StoredMediaObject
} from "./types.js";

function isMissingObjectError(error: unknown): boolean {
  if (typeof error !== "object" || error === null) return false;
  const candidate = error as {
    name?: unknown;
    $metadata?: { httpStatusCode?: unknown };
  };
  return candidate.name === "NoSuchKey" || candidate.$metadata?.httpStatusCode === 404;
}

export class S3MediaStorage implements MediaStorage {
  readonly #config: S3MediaStorageConfig;
  readonly #client: Pick<S3Client, "send">;

  constructor(config: S3MediaStorageConfig, client?: Pick<S3Client, "send">) {
    this.#config = config;
    this.#client =
      client ??
      new S3Client({
        endpoint: config.endpoint,
        region: config.region,
        forcePathStyle: config.forcePathStyle,
        credentials: {
          accessKeyId: config.accessKeyId,
          secretAccessKey: config.secretAccessKey
        }
      });
  }

  async put(input: PutMediaObjectInput): Promise<StoredMediaObject> {
    const storageKey = normalizeMediaStorageKey(input.storageKey);
    const body = input.stream ?? input.bytes;
    const contentLength = input.stream ? input.contentLength : input.bytes.byteLength;
    await this.#client.send(
      new PutObjectCommand({
        ACL: "public-read",
        Body: body,
        Bucket: this.#config.bucket,
        ContentLength: contentLength,
        ContentType: input.contentType,
        Key: storageKey
      })
    );

    return {
      storageProvider: "S3",
      bucket: this.#config.bucket,
      storageKey,
      publicUrl: `${this.#config.publicBaseUrl}/${encodeMediaStorageKey(storageKey)}`
    };
  }

  async probe() {
    await this.#client.send(new HeadBucketCommand({ Bucket: this.#config.bucket }), {
      abortSignal: AbortSignal.timeout(3000)
    });
  }

  async size(storageKey: string) {
    try {
      const result = await this.#client.send(
        new HeadObjectCommand({
          Bucket: this.#config.bucket,
          Key: normalizeMediaStorageKey(storageKey)
        }),
        { abortSignal: AbortSignal.timeout(3000) }
      );
      if (result.ContentLength === undefined) throw new Error("Missing content length");
      return result.ContentLength;
    } catch (error) {
      if (isMissingObjectError(error)) return null;
      throw error;
    }
  }

  async read(storageKey: string): Promise<Uint8Array> {
    const normalizedKey = normalizeMediaStorageKey(storageKey);
    const result = await this.#client.send(
      new GetObjectCommand({
        Bucket: this.#config.bucket,
        Key: normalizedKey
      })
    );
    if (!result.Body) {
      throw new Error(`S3 returned no body for media object: ${normalizedKey}`);
    }
    return result.Body.transformToByteArray();
  }

  async delete(storageKey: string): Promise<void> {
    const normalizedKey = normalizeMediaStorageKey(storageKey);
    try {
      await this.#client.send(
        new DeleteObjectCommand({
          Bucket: this.#config.bucket,
          Key: normalizedKey
        })
      );
    } catch (error) {
      if (!isMissingObjectError(error)) throw error;
    }
  }
}
