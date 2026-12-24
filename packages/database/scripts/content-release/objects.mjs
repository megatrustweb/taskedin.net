/** The package contains hash-addressed bytes only. Original storage keys remain CMS data. */
import { lstat, mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { isAbsolute, join, resolve, relative } from "node:path";
import { check, hash, hex, workspace } from "./contract.mjs";

const maxBytes = 64 * 1024 * 1024;
const maxTotal = 2 * 1024 * 1024 * 1024;
const typeTests = {
  "image/png": (bytes) => bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a",
  "image/jpeg": (bytes) => bytes.subarray(0, 3).toString("hex") === "ffd8ff",
  "image/webp": (bytes) =>
    bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP",
  "image/svg+xml": (bytes) =>
    /<svg[\s>]/iu.test(bytes.toString("utf8", 0, 1024)) &&
    !/<script[\s>]|\bon[a-z]+\s*=|javascript:/iu.test(bytes.toString()),
  "application/pdf": (bytes) => bytes.toString("ascii", 0, 5) === "%PDF-"
};

export function objectList(files) {
  const objects = new Map();
  function add(key, type, size) {
    check(
      typeof key === "string" &&
        key.length < 350 &&
        key.split("/").every((k) => /^[\w-]+(?:\.[\w-]+)*$/u.test(k)),
      "unsafe-storage-key"
    );
    check(Object.hasOwn(typeTests, type), "unknown-media-type");
    const prev = objects.get(key);
    check(!prev || prev.type === type, "conflicting-media-identity");
    objects.set(key, { key, type, size: size ?? prev?.size });
  }
  for (const file of files) {
    add(file.storageKey, file.mimeType, file.fileSize);
    for (const variant of file.metadata?.variants ?? []) {
      check(variant.url.startsWith("/uploads/"), "foreign-variant");
      add(variant.url.slice("/uploads/".length), variant.mimeType);
    }
  }
  check(objects.size > 0 && objects.size <= 10000, "invalid-media-count");
  return [...objects.values()].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));
}

async function safeRoot(path) {
  check(
    isAbsolute(path) &&
      resolve(path) === (await realpath(path)) &&
      (await lstat(path)).isDirectory(),
    "unsafe-root"
  );
}

async function fileBytes(file) {
  const stat = await lstat(file);
  check(stat.isFile() && stat.nlink === 1 && stat.size > 0 && stat.size <= maxBytes, "unsafe-file");
  return readFile(file);
}

async function local(root, key, bytes) {
  await safeRoot(root);
  const parts = key.split("/");
  let folder = root;
  for (const part of parts.slice(0, -1)) {
    folder = join(folder, part);
    if (bytes)
      await mkdir(folder, { mode: 0o750 }).catch((e) => {
        if (e.code !== "EEXIST") throw e;
      });
    await safeRoot(folder);
  }
  const path = join(folder, parts.at(-1));
  if (bytes) await writeFile(path, bytes, { flag: "wx", mode: 0o640 });
  return fileBytes(path);
}

export function storage(env, source = false) {
  if (!source && env.APP_ENV === "staging") {
    const root = env.MEDIA_LOCAL_UPLOAD_DIR;
    return {
      identity: root,
      operation: (key, _type, bytes) => local(root, key, bytes),
      close: () => {}
    };
  }
  const { S3Client, GetObjectCommand, PutObjectCommand } = workspace("media")("@aws-sdk/client-s3");
  const url = new URL(env.S3_ENDPOINT);
  check(
    !url.username &&
      !url.password &&
      !url.search &&
      !url.hash &&
      env.S3_BUCKET &&
      env.S3_REGION &&
      env.S3_ACCESS_KEY_ID &&
      env.S3_SECRET_ACCESS_KEY,
    "bad-storage-config"
  );
  check(
    source ? ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) : url.protocol === "https:",
    "storage-transport"
  );
  const s3 = new S3Client({
    endpoint: url.href,
    region: env.S3_REGION,
    forcePathStyle: env.S3_FORCE_PATH_STYLE === "true",
    credentials: { accessKeyId: env.S3_ACCESS_KEY_ID, secretAccessKey: env.S3_SECRET_ACCESS_KEY },
    maxAttempts: 2
  });
  async function operation(key, type, bytes) {
    const input = { Bucket: env.S3_BUCKET, Key: key };
    const options = { abortSignal: AbortSignal.timeout(25000) };
    if (bytes) {
      await s3.send(
        new PutObjectCommand({
          ...input,
          Body: bytes,
          ContentType: type,
          IfNoneMatch: "*",
          ACL: "public-read"
        }),
        options
      );
    }
    const result = await s3.send(new GetObjectCommand(input), options);
    if (!(result.ContentLength > 0 && result.ContentLength <= maxBytes)) {
      result.Body?.destroy();
      check(false, "object-size");
    }
    return Buffer.from(await result.Body.transformToByteArray());
  }
  return { identity: [url.href, env.S3_BUCKET], operation, close: () => s3.destroy() };
}

function checkObject(object, bytes) {
  check(
    bytes.length &&
      bytes.length <= maxBytes &&
      (object.size === undefined || object.size === bytes.length),
    "media-size"
  );
  check(typeTests[object.type](bytes), "media-signature");
  const sha = hash(bytes);
  const fromKey = object.key.split("/").at(-1).split(".")[0];
  if (hex.test(fromKey)) check(sha === fromKey, "key-checksum");
  if (object.sha256) check(sha === object.sha256, "object-checksum");
  return sha;
}

export async function exportObjects(dir, files, source) {
  const objects = objectList(files);
  const seen = new Set();
  await mkdir(join(dir, "objects"), { mode: 0o700 });
  let total = 0;
  for (const o of objects) {
    const bytes = await source.operation(o.key, o.type);
    total += bytes.length;
    check(total <= maxTotal, "package-too-large");
    o.sha256 = checkObject(o, bytes);
    o.size = bytes.length;
    if (!seen.has(o.sha256)) {
      await writeFile(join(dir, "objects", o.sha256), bytes, { mode: 0o600, flag: "wx" });
      seen.add(o.sha256);
    }
  }
  return objects;
}

export async function manifest(dir, expected) {
  await safeRoot(dir);
  const bytes = await fileBytes(join(dir, "content.json"));
  check(hash(bytes) === expected, "manifest-checksum");
  return JSON.parse(bytes.toString("utf8"));
}

export async function inspectObjects(dir, pkg, target, write = false) {
  const objects = objectList(pkg.tables.MediaFile);
  check(Array.isArray(pkg.objects) && objects.length === pkg.objects.length, "object-inventory");
  const root = join(dir, "objects");
  await safeRoot(root);
  let total = 0;
  const missing = [];
  for (const [i, o] of objects.entries()) {
    const info = pkg.objects[i];
    check(
      o.key === info.key &&
        o.type === info.type &&
        hex.test(info.sha256) &&
        (!o.size || o.size === info.size),
      "object-metadata"
    );
    const bytes = await fileBytes(join(root, info.sha256));
    total += bytes.length;
    check(total <= maxTotal, "package-too-large");
    checkObject(info, bytes);
    try {
      const remote = await target.operation(o.key, o.type);
      checkObject(info, remote);
    } catch (err) {
      if (err.code !== "ENOENT" && err.name !== "NoSuchKey") throw err;
      missing.push(info.sha256);
      if (write) checkObject(info, await target.operation(o.key, o.type, bytes));
    }
  }
  return { total, missing };
}

export async function createDirectory(dir) {
  check(
    (isAbsolute(dir) && relative(process.cwd(), dir).startsWith("..")) ||
      (isAbsolute(dir) && isAbsolute(relative(process.cwd(), dir))),
    "output-must-be-outside-checkout"
  );
  await mkdir(dir, { mode: 0o700 });
  await safeRoot(dir);
}
