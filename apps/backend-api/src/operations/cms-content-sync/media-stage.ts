import { link, lstat, mkdir, readFile, realpath, rm, rmdir, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve } from "node:path";

import { normalizeMediaStorageKey } from "@taskedin/media";

import { sha256Hex } from "./canonical.js";

export interface StageMediaInput {
  storageKey: string;
  bytes: Uint8Array;
  size: number;
  sha256: string;
}

export interface StageMediaOptions {
  localUploadDir: string;
  packageSha256: string;
  media: readonly StageMediaInput[];
}

export interface StagedMediaEntry {
  storageKey: string;
  stagedPath: string;
  destinationPath: string;
  sha256: string;
  size: number;
}

export interface StagedMediaSet {
  entries: readonly StagedMediaEntry[];
  promote(): Promise<void>;
  rollbackPromotion(): Promise<void>;
  cleanupAfterCommit(): Promise<void>;
}

const isMissing = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "code" in error && error.code === "ENOENT";

const isExisting = (error: unknown): boolean =>
  typeof error === "object" && error !== null && "code" in error && error.code === "EEXIST";

const assertWithin = (root: string, candidate: string, label: string) => {
  const relation = relative(root, candidate);
  if (!relation || relation.startsWith("..") || isAbsolute(relation)) {
    throw new Error(`${label} escapes the media root`);
  }
};

const ensureSafeParent = async (root: string, filePath: string) => {
  const parent = dirname(filePath);
  await mkdir(parent, { recursive: true, mode: 0o700 });
  const canonicalParent = await realpath(parent);
  if (canonicalParent !== root) assertWithin(root, canonicalParent, "Media parent");
};

const assertRegularFile = async (path: string) => {
  const info = await lstat(path);
  if (!info.isFile() || info.isSymbolicLink())
    throw new Error(`Media path is not a regular file: ${path}`);
};

const sameBytes = async (path: string, expectedHash: string, expectedSize: number) => {
  await assertRegularFile(path);
  const existing = await readFile(path);
  return existing.byteLength === expectedSize && sha256Hex(existing) === expectedHash;
};

export const stageMedia = async (options: StageMediaOptions): Promise<StagedMediaSet> => {
  if (!/^[a-f0-9]{64}$/u.test(options.packageSha256)) {
    throw new Error("Package SHA-256 must be a lowercase 64-character hex value");
  }
  const root = resolve(options.localUploadDir);
  await mkdir(root, { recursive: true, mode: 0o700 });
  const canonicalRoot = await realpath(root);
  const stagingRoot = resolve(canonicalRoot, ".taskedin-sync", options.packageSha256);
  assertWithin(canonicalRoot, stagingRoot, "Media staging directory");
  const seen = new Set<string>();
  const entries: StagedMediaEntry[] = [];

  for (const item of options.media) {
    const storageKey = normalizeMediaStorageKey(item.storageKey);
    if (seen.has(storageKey)) throw new Error(`Duplicate staged media key: ${storageKey}`);
    seen.add(storageKey);
    if (item.bytes.byteLength !== item.size) throw new Error(`Media size mismatch: ${storageKey}`);
    if (sha256Hex(item.bytes) !== item.sha256)
      throw new Error(`Media checksum mismatch: ${storageKey}`);
    const stagedPath = resolve(stagingRoot, ...storageKey.split("/"));
    const destinationPath = resolve(canonicalRoot, ...storageKey.split("/"));
    assertWithin(stagingRoot, stagedPath, "Staged media path");
    assertWithin(canonicalRoot, destinationPath, "Media destination");
    await ensureSafeParent(canonicalRoot, stagedPath);
    try {
      await writeFile(stagedPath, item.bytes, { flag: "wx", mode: 0o600 });
    } catch (error) {
      if (!isExisting(error) || !(await sameBytes(stagedPath, item.sha256, item.size))) {
        throw new Error(`Staged media conflict: ${storageKey}`, { cause: error });
      }
    }
    entries.push({ storageKey, stagedPath, destinationPath, sha256: item.sha256, size: item.size });
  }

  const createdDestinations = new Set<string>();
  return {
    entries,
    async promote() {
      for (const entry of entries) {
        await ensureSafeParent(canonicalRoot, entry.destinationPath);
        try {
          await link(entry.stagedPath, entry.destinationPath);
          createdDestinations.add(entry.destinationPath);
        } catch (error) {
          if (!isExisting(error)) throw error;
          if (!(await sameBytes(entry.destinationPath, entry.sha256, entry.size))) {
            throw new Error(`Existing media has different bytes: ${entry.storageKey}`, {
              cause: error
            });
          }
        }
      }
    },
    async rollbackPromotion() {
      await Promise.all(
        [...createdDestinations].map(async (path) => {
          await rm(path, { force: true });
          createdDestinations.delete(path);
        })
      );
    },
    async cleanupAfterCommit() {
      const canonicalStagingParent = resolve(canonicalRoot, ".taskedin-sync");
      assertWithin(canonicalRoot, stagingRoot, "Media staging cleanup");
      await rm(stagingRoot, { recursive: true, force: true });
      try {
        await rmdir(canonicalStagingParent);
      } catch (error) {
        if (
          !isMissing(error) &&
          !(
            typeof error === "object" &&
            error !== null &&
            "code" in error &&
            error.code === "ENOTEMPTY"
          )
        ) {
          throw error;
        }
      }
    }
  };
};
