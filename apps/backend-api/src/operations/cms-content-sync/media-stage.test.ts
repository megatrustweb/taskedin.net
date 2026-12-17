import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";

import { sha256Hex } from "./canonical.js";
import { stageMedia } from "./media-stage.js";

const packageHash = "a".repeat(64);
const bytes = new TextEncoder().encode("logo");

const input = (root: string, storageKey = "brand/logo.svg", value = bytes) => ({
  localUploadDir: root,
  packageSha256: packageHash,
  media: [{ storageKey, bytes: value, size: value.byteLength, sha256: sha256Hex(value) }]
});

describe("local media staging and promotion", () => {
  it.each(["../escape", "/absolute", "C:/absolute", "brand//logo.svg"])(
    "rejects unsafe storage key %j",
    async (storageKey) => {
      const root = mkdtempSync(join(tmpdir(), "taskedin-media-stage-unsafe-"));
      await expect(stageMedia(input(root, storageKey))).rejects.toThrow(/safe relative paths/u);
    }
  );

  it("rejects checksum and size mismatches before promotion", async () => {
    const root = mkdtempSync(join(tmpdir(), "taskedin-media-stage-integrity-"));
    await expect(
      stageMedia({
        ...input(root),
        media: [{ storageKey: "a.png", bytes, size: 99, sha256: sha256Hex(bytes) }]
      })
    ).rejects.toThrow(/size mismatch/u);
    await expect(
      stageMedia({
        ...input(root),
        packageSha256: "b".repeat(64),
        media: [{ storageKey: "a.png", bytes, size: bytes.byteLength, sha256: "0".repeat(64) }]
      })
    ).rejects.toThrow(/checksum mismatch/u);
  });

  it("promotes by exclusive links and rollback removes only run-created files", async () => {
    const root = mkdtempSync(join(tmpdir(), "taskedin-media-stage-promote-"));
    const existingPath = join(root, "existing.svg");
    writeFileSync(existingPath, bytes);
    const staged = await stageMedia({
      localUploadDir: root,
      packageSha256: packageHash,
      media: [
        { storageKey: "existing.svg", bytes, size: bytes.byteLength, sha256: sha256Hex(bytes) },
        { storageKey: "new/logo.svg", bytes, size: bytes.byteLength, sha256: sha256Hex(bytes) }
      ]
    });

    await staged.promote();
    expect(readFileSync(join(root, "new/logo.svg"))).toEqual(Buffer.from(bytes));
    await staged.rollbackPromotion();
    expect(existsSync(existingPath)).toBe(true);
    expect(existsSync(join(root, "new/logo.svg"))).toBe(false);
  });

  it("reuses equal existing bytes, rejects unequal bytes, and cleanup keeps pre-existing files", async () => {
    const root = mkdtempSync(join(tmpdir(), "taskedin-media-stage-existing-"));
    await mkdir(dirname(join(root, "brand/logo.svg")), { recursive: true });
    writeFileSync(join(root, "brand/logo.svg"), bytes);
    const staged = await stageMedia(input(root));
    await staged.promote();
    await staged.cleanupAfterCommit();
    expect(readFileSync(join(root, "brand/logo.svg"))).toEqual(Buffer.from(bytes));
    expect(existsSync(join(root, ".taskedin-sync", packageHash))).toBe(false);

    const secondRoot = mkdtempSync(join(tmpdir(), "taskedin-media-stage-conflict-"));
    await mkdir(dirname(join(secondRoot, "brand/logo.svg")), { recursive: true });
    writeFileSync(join(secondRoot, "brand/logo.svg"), "different");
    const conflict = await stageMedia(input(secondRoot));
    await expect(conflict.promote()).rejects.toThrow(/different bytes/u);
    expect(readFileSync(join(secondRoot, "brand/logo.svg"), "utf8")).toBe("different");
  });

  it("uses exclusive staging and accepts only an identical prior staged copy", async () => {
    const root = mkdtempSync(join(tmpdir(), "taskedin-media-stage-exclusive-"));
    const stagedPath = join(root, ".taskedin-sync", packageHash, "brand/logo.svg");
    await mkdir(dirname(stagedPath), { recursive: true });
    writeFileSync(stagedPath, "different");
    await expect(stageMedia(input(root))).rejects.toThrow(/staged media conflict/iu);
  });
});
