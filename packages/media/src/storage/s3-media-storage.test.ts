import {
  DeleteObjectCommand,
  GetObjectCommand,
  PutObjectCommand,
  type S3Client
} from "@aws-sdk/client-s3";
import { describe, expect, it } from "vitest";
import { Readable } from "node:stream";
import { S3MediaStorage } from "./s3-media-storage.js";
import type { S3MediaStorageConfig } from "./types.js";

const config: S3MediaStorageConfig = {
  provider: "s3",
  accessKeyId: "access",
  bucket: "taskedin-staging-media",
  endpoint: "https://fra1.digitaloceanspaces.com",
  forcePathStyle: false,
  publicBaseUrl: "https://taskedin-staging-media.fra1.digitaloceanspaces.com",
  region: "fra1",
  secretAccessKey: "secret"
};

function clientWith(
  send: (command: PutObjectCommand | GetObjectCommand | DeleteObjectCommand) => Promise<unknown>
) {
  return { send } as Pick<S3Client, "send">;
}

describe("S3MediaStorage", () => {
  it("stores public media with the configured bucket and a path-safe public URL", async () => {
    const commands: unknown[] = [];
    const storage = new S3MediaStorage(
      config,
      clientWith(async (command) => {
        commands.push(command);
        return {};
      })
    );

    await expect(
      storage.put({
        bytes: new Uint8Array([1, 2, 3]),
        contentType: "image/png",
        storageKey: "media/team photo.png"
      })
    ).resolves.toEqual({
      bucket: "taskedin-staging-media",
      publicUrl:
        "https://taskedin-staging-media.fra1.digitaloceanspaces.com/media/team%20photo.png",
      storageKey: "media/team photo.png",
      storageProvider: "S3"
    });

    expect(commands).toHaveLength(1);
    expect(commands[0]).toBeInstanceOf(PutObjectCommand);
    expect((commands[0] as PutObjectCommand).input).toEqual({
      ACL: "public-read",
      Body: new Uint8Array([1, 2, 3]),
      Bucket: "taskedin-staging-media",
      ContentLength: 3,
      ContentType: "image/png",
      Key: "media/team photo.png"
    });
  });

  it("reads object bytes from the S3 response body", async () => {
    const storage = new S3MediaStorage(
      config,
      clientWith(async (command) => {
        expect(command).toBeInstanceOf(GetObjectCommand);
        return {
          Body: {
            transformToByteArray: async () => new Uint8Array([4, 5, 6])
          }
        };
      })
    );

    await expect(storage.read("media/photo.png")).resolves.toEqual(new Uint8Array([4, 5, 6]));
  });

  it("forwards a stream with its exact content length", async () => {
    const commands: unknown[] = [];
    const storage = new S3MediaStorage(
      config,
      clientWith(async (command) => {
        commands.push(command);
        return {};
      })
    );
    const stream = Readable.from([Buffer.from([1, 2, 3, 4])]);

    await storage.put({
      contentLength: 4,
      contentType: "video/mp4",
      storageKey: "media/video.mp4",
      stream
    });

    expect((commands[0] as PutObjectCommand).input).toMatchObject({
      Body: stream,
      ContentLength: 4
    });
  });

  it("rejects a read response without an object body", async () => {
    const storage = new S3MediaStorage(
      config,
      clientWith(async () => ({}))
    );

    await expect(storage.read("media/missing.png")).rejects.toThrow(
      "S3 returned no body for media object: media/missing.png"
    );
  });

  it("deletes objects and treats an S3 missing-object response as success", async () => {
    const commands: unknown[] = [];
    const storage = new S3MediaStorage(
      config,
      clientWith(async (command) => {
        commands.push(command);
        if (commands.length === 2) {
          throw Object.assign(new Error("missing"), {
            name: "NoSuchKey",
            $metadata: { httpStatusCode: 404 }
          });
        }
        return {};
      })
    );

    await storage.delete("media/photo.png");
    await storage.delete("media/photo.png");

    expect(commands).toHaveLength(2);
    expect(commands[0]).toBeInstanceOf(DeleteObjectCommand);
    expect((commands[0] as DeleteObjectCommand).input).toEqual({
      Bucket: "taskedin-staging-media",
      Key: "media/photo.png"
    });
  });

  it("propagates non-missing S3 delete failures", async () => {
    const storage = new S3MediaStorage(
      config,
      clientWith(async () => {
        throw Object.assign(new Error("unavailable"), {
          name: "ServiceUnavailable",
          $metadata: { httpStatusCode: 503 }
        });
      })
    );

    await expect(storage.delete("media/photo.png")).rejects.toThrow("unavailable");
  });
});
