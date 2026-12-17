import { mkdtemp, readFile, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Readable } from "node:stream";
import { afterEach, describe, expect, it } from "vitest";
import { LocalMediaStorage } from "./local-media-storage.js";

const temporaryDirectories: string[] = [];

async function createStorage() {
  const rootDirectory = await mkdtemp(join(tmpdir(), "taskedin-media-storage-"));
  temporaryDirectories.push(rootDirectory);
  return {
    rootDirectory,
    storage: new LocalMediaStorage({
      provider: "local",
      publicPrefix: "/uploads",
      rootDirectory
    })
  };
}

afterEach(async () => {
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { force: true, recursive: true }))
  );
});

describe("LocalMediaStorage", () => {
  it("stores, reads, replaces, and idempotently deletes media bytes", async () => {
    const { rootDirectory, storage } = await createStorage();

    const stored = await storage.put({
      bytes: new Uint8Array([1, 2, 3]),
      contentType: "image/png",
      storageKey: "media/team photo.png"
    });

    expect(stored).toEqual({
      bucket: null,
      publicUrl: "/uploads/media/team%20photo.png",
      storageKey: "media/team photo.png",
      storageProvider: "LOCAL_PLACEHOLDER"
    });
    await expect(readFile(join(rootDirectory, "media", "team photo.png"))).resolves.toEqual(
      Buffer.from([1, 2, 3])
    );
    await expect(storage.read("media/team photo.png")).resolves.toEqual(new Uint8Array([1, 2, 3]));

    await storage.put({
      bytes: new Uint8Array([9, 8]),
      contentType: "image/png",
      storageKey: "media/team photo.png"
    });
    await expect(storage.read("media/team photo.png")).resolves.toEqual(new Uint8Array([9, 8]));

    await storage.delete("media/team photo.png");
    await storage.delete("media/team photo.png");
    await expect(storage.read("media/team photo.png")).rejects.toMatchObject({ code: "ENOENT" });
  });

  it.each(["../outside.png", "/absolute.png", "C:\\absolute.png", "media/../../outside.png"])(
    "rejects unsafe storage key %s",
    async (storageKey) => {
      const { storage } = await createStorage();

      await expect(
        storage.put({
          bytes: new Uint8Array([1]),
          contentType: "image/png",
          storageKey
        })
      ).rejects.toThrow("Media storage keys must be safe relative paths.");
    }
  );

  it("streams a known-length object without buffering it in the adapter", async () => {
    const { rootDirectory, storage } = await createStorage();
    const stream = Readable.from([Buffer.from([1, 2]), Buffer.from([3, 4])]);

    await storage.put({
      contentLength: 4,
      contentType: "video/mp4",
      storageKey: "media/video.mp4",
      stream
    });

    await expect(readFile(join(rootDirectory, "media", "video.mp4"))).resolves.toEqual(
      Buffer.from([1, 2, 3, 4])
    );
  });

  it("streams a representative 32 MiB object in bounded chunks", async () => {
    const { rootDirectory, storage } = await createStorage();
    const chunkSize = 1024 * 1024;
    const chunkCount = 32;
    const chunk = Buffer.alloc(chunkSize, 0x5a);
    const stream = Readable.from(
      (async function* () {
        for (let index = 0; index < chunkCount; index += 1) yield chunk;
      })()
    );

    await storage.put({
      contentLength: chunkSize * chunkCount,
      contentType: "video/mp4",
      storageKey: "media/representative-large-video.mp4",
      stream
    });

    await expect(
      stat(join(rootDirectory, "media", "representative-large-video.mp4"))
    ).resolves.toMatchObject({ size: chunkSize * chunkCount });
  });

  it("removes a partial local object when the input stream fails", async () => {
    const { rootDirectory, storage } = await createStorage();
    const stream = Readable.from(
      (async function* () {
        yield Buffer.from([1, 2]);
        throw new Error("stream failed");
      })()
    );

    await expect(
      storage.put({
        contentLength: 4,
        contentType: "video/mp4",
        storageKey: "media/partial.mp4",
        stream
      })
    ).rejects.toThrow("stream failed");
    await expect(readFile(join(rootDirectory, "media", "partial.mp4"))).rejects.toMatchObject({
      code: "ENOENT"
    });
  });

  it.each([
    ["shorter", Buffer.from([1, 2]), 3],
    ["longer", Buffer.from([1, 2, 3, 4]), 3]
  ])("rejects a %s stream than its declared length", async (testCase, bytes, contentLength) => {
    const { rootDirectory, storage } = await createStorage();

    await expect(
      storage.put({
        contentLength,
        contentType: "video/mp4",
        storageKey: `media/${testCase}.mp4`,
        stream: Readable.from([bytes])
      })
    ).rejects.toThrow(/declared content length/i);
    await expect(readFile(join(rootDirectory, "media", `${testCase}.mp4`))).rejects.toMatchObject({
      code: "ENOENT"
    });
  });
});
