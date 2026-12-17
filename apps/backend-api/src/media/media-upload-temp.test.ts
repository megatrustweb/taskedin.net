import { mkdtemp, readFile, rm, stat, utimes, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { lastValueFrom, of, throwError } from "rxjs";
import {
  cleanupStaleMediaUploadFiles,
  createMediaUploadTempFileName,
  MediaUploadCleanupInterceptor,
  readMediaUploadPrefix,
  removeMediaUploadTempFile,
  verifyMediaUploadTempFile
} from "./media-upload-temp.js";

const temporaryDirectories: string[] = [];
const previousUploadTempDirectory = process.env.MEDIA_UPLOAD_TEMP_DIR;

async function tempDirectory() {
  const directory = await mkdtemp(join(tmpdir(), "taskedin-upload-temp-test-"));
  temporaryDirectories.push(directory);
  return directory;
}

afterEach(async () => {
  if (previousUploadTempDirectory === undefined) delete process.env.MEDIA_UPLOAD_TEMP_DIR;
  else process.env.MEDIA_UPLOAD_TEMP_DIR = previousUploadTempDirectory;
  await Promise.all(
    temporaryDirectories
      .splice(0)
      .map((directory) => rm(directory, { recursive: true, force: true }))
  );
});

describe("media upload temporary lifecycle", () => {
  it("creates unpredictable Taskedin-owned filenames without using the client filename", () => {
    const first = createMediaUploadTempFileName();
    const second = createMediaUploadTempFileName();

    expect(first).toMatch(
      /^taskedin-upload-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.tmp$/
    );
    expect(second).not.toBe(first);
    expect(first).not.toContain("../");
  });

  it("reads only the requested signature prefix and verifies the exact disk length", async () => {
    const directory = await tempDirectory();
    const path = join(directory, createMediaUploadTempFileName());
    await writeFile(path, Buffer.alloc(2 * 1024 * 1024, 7));

    await expect(
      verifyMediaUploadTempFile({ path, size: 2 * 1024 * 1024 }, directory)
    ).resolves.toMatchObject({ path, size: 2 * 1024 * 1024 });
    await expect(readMediaUploadPrefix(path, 12, directory)).resolves.toHaveLength(12);
    await expect(
      verifyMediaUploadTempFile({ path, size: 2 * 1024 * 1024 - 1 }, directory)
    ).rejects.toThrow(/size/i);
  });

  it("rejects files outside the owned directory and removes owned files idempotently", async () => {
    const directory = await tempDirectory();
    const outside = join(await tempDirectory(), createMediaUploadTempFileName());
    await writeFile(outside, "outside");

    await expect(readMediaUploadPrefix(outside, 12, directory)).rejects.toThrow(/temporary/i);

    const owned = join(directory, createMediaUploadTempFileName());
    await writeFile(owned, "owned");
    await removeMediaUploadTempFile(owned, directory);
    await removeMediaUploadTempFile(owned, directory);
    await expect(stat(owned)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("cleans only stale Taskedin-owned regular files", async () => {
    const directory = await tempDirectory();
    const stale = join(directory, createMediaUploadTempFileName());
    const recent = join(directory, createMediaUploadTempFileName());
    const foreign = join(directory, "do-not-delete.txt");
    await Promise.all([
      writeFile(stale, "stale"),
      writeFile(recent, "recent"),
      writeFile(foreign, "foreign")
    ]);
    const now = new Date("2026-10-07T08:00:00.000Z");
    const old = new Date(now.getTime() - 3_600_000);
    await utimes(stale, old, old);
    await utimes(recent, now, now);

    await cleanupStaleMediaUploadFiles({ directory, maxAgeMs: 60_000, now: now.getTime() });

    await expect(stat(stale)).rejects.toMatchObject({ code: "ENOENT" });
    await expect(readFile(recent, "utf8")).resolves.toBe("recent");
    await expect(readFile(foreign, "utf8")).resolves.toBe("foreign");
  });

  it("removes an uploaded temp file after the request pipeline succeeds", async () => {
    const directory = await tempDirectory();
    process.env.MEDIA_UPLOAD_TEMP_DIR = directory;
    const path = join(directory, createMediaUploadTempFileName());
    await writeFile(path, "upload");
    const interceptor = new MediaUploadCleanupInterceptor();
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ file: { path } }) })
    };

    await expect(
      lastValueFrom(interceptor.intercept(context as never, { handle: () => of("ok") }))
    ).resolves.toBe("ok");
    await expect(stat(path)).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("removes an uploaded temp file without replacing a pipeline error", async () => {
    const directory = await tempDirectory();
    process.env.MEDIA_UPLOAD_TEMP_DIR = directory;
    const path = join(directory, createMediaUploadTempFileName());
    await writeFile(path, "upload");
    const expected = new Error("validation failed");
    const interceptor = new MediaUploadCleanupInterceptor();
    const context = {
      switchToHttp: () => ({ getRequest: () => ({ file: { path } }) })
    };

    await expect(
      lastValueFrom(
        interceptor.intercept(context as never, {
          handle: () => throwError(() => expected)
        })
      )
    ).rejects.toBe(expected);
    await expect(stat(path)).rejects.toMatchObject({ code: "ENOENT" });
  });
});
