import { createWriteStream } from "node:fs";
import { mkdir, readFile, rm, writeFile, stat } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type {
  LocalMediaStorageConfig,
  MediaStorage,
  PutMediaObjectInput,
  StoredMediaObject
} from "./types.js";

export function normalizeMediaStorageKey(storageKey: string): string {
  const normalized = storageKey.trim().replaceAll("\\", "/");
  const segments = normalized.split("/");
  const hasUnsafeSegment = segments.some(
    (segment) => !segment || segment === "." || segment === ".."
  );

  if (
    !normalized ||
    normalized.startsWith("/") ||
    /^[a-z]:\//i.test(normalized) ||
    hasUnsafeSegment
  ) {
    throw new Error("Media storage keys must be safe relative paths.");
  }

  return segments.join("/");
}

export function encodeMediaStorageKey(storageKey: string): string {
  return normalizeMediaStorageKey(storageKey).split("/").map(encodeURIComponent).join("/");
}

function resolveStoragePath(rootDirectory: string, storageKey: string): string {
  const normalizedRoot = resolve(rootDirectory);
  const normalizedKey = normalizeMediaStorageKey(storageKey);
  const filePath = resolve(normalizedRoot, ...normalizedKey.split("/"));
  const relation = relative(normalizedRoot, filePath);

  if (!relation || relation.startsWith("..") || isAbsolute(relation)) {
    throw new Error("Media storage keys must be safe relative paths.");
  }

  return filePath;
}

function exactLengthMeter(expectedLength: number) {
  if (!Number.isSafeInteger(expectedLength) || expectedLength < 0) {
    throw new Error("Streamed media content length must be a non-negative safe integer.");
  }
  let received = 0;
  return new Transform({
    transform(chunk: Buffer, _encoding, callback) {
      received += chunk.length;
      if (received > expectedLength) {
        callback(new Error("Streamed media exceeded its declared content length."));
        return;
      }
      callback(null, chunk);
    },
    flush(callback) {
      if (received !== expectedLength) {
        callback(new Error("Streamed media did not match its declared content length."));
        return;
      }
      callback();
    }
  });
}

export class LocalMediaStorage implements MediaStorage {
  readonly #rootDirectory: string;
  readonly #publicPrefix: string;

  constructor(config: LocalMediaStorageConfig) {
    this.#rootDirectory = resolve(config.rootDirectory);
    this.#publicPrefix = `/${config.publicPrefix.replace(/^\/+|\/+$/g, "")}`;
  }

  async put(input: PutMediaObjectInput): Promise<StoredMediaObject> {
    const storageKey = normalizeMediaStorageKey(input.storageKey);
    const filePath = resolveStoragePath(this.#rootDirectory, storageKey);
    await mkdir(dirname(filePath), { recursive: true });
    if (input.stream) {
      try {
        await pipeline(
          input.stream,
          exactLengthMeter(input.contentLength),
          createWriteStream(filePath, { flags: "w", mode: 0o640 })
        );
      } catch (error) {
        await rm(filePath, { force: true }).catch(() => undefined);
        throw error;
      }
    } else {
      await writeFile(filePath, input.bytes, { mode: 0o640 });
    }

    return {
      storageProvider: "LOCAL_PLACEHOLDER",
      bucket: null,
      storageKey,
      publicUrl: `${this.#publicPrefix}/${encodeMediaStorageKey(storageKey)}`
    };
  }

  async probe() {
    if (!(await stat(this.#rootDirectory)).isDirectory()) throw new Error("Media root unavailable");
  }

  async size(storageKey: string) {
    try {
      const file = await stat(resolveStoragePath(this.#rootDirectory, storageKey));
      return file.isFile() ? file.size : null;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
      throw error;
    }
  }

  async read(storageKey: string): Promise<Uint8Array> {
    const bytes = await readFile(resolveStoragePath(this.#rootDirectory, storageKey));
    return new Uint8Array(bytes);
  }

  async delete(storageKey: string): Promise<void> {
    await rm(resolveStoragePath(this.#rootDirectory, storageKey), { force: true });
  }
}
