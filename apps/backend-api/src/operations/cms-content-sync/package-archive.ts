import { execFileSync } from "node:child_process";
import {
  constants,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, resolve } from "node:path";

import { canonicalStringify, sha256Hex } from "./canonical.js";
import {
  CONTENT_SYNC_FORMAT_VERSION,
  type ArchiveInput,
  type ArchiveSummary,
  type ContentSyncManifestV1,
  type VerifiedArchive
} from "./contracts.js";

const REQUIRED_MEMBERS = ["checksums.sha256", "manifest.json", "records.json", "references.json"];

const isUnsafePath = (path: string): boolean => {
  if (
    !path ||
    [...path].some((character) => {
      const code = character.charCodeAt(0);
      return code <= 31 || code === 127;
    })
  )
    return true;
  if (path.includes("\\") || path.startsWith("/") || /^[A-Za-z]:/u.test(path)) return true;
  return path.split("/").some((part) => !part || part === "." || part === "..");
};

const assertSafeMediaPath = (path: string) => {
  if (isUnsafePath(path) || !path.startsWith("media/")) {
    throw new Error(`Unsafe media member path: ${JSON.stringify(path)}`);
  }
};

const writeExclusive = (path: string, bytes: string | Uint8Array) => {
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  writeFileSync(path, bytes, { flag: "wx", mode: 0o600 });
};

const runTar = (args: readonly string[]) =>
  execFileSync("tar", [...args], {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"]
  });

const sortedUnique = (values: readonly string[]): string[] => {
  const result = [...values].sort();
  if (new Set(result).size !== result.length) throw new Error("Archive contains duplicate members");
  return result;
};

export const createContentArchive = async (input: ArchiveInput): Promise<ArchiveSummary> => {
  if (!isAbsolute(input.outputPath) || !input.outputPath.endsWith(".tar.gz")) {
    throw new Error("Output must be a new absolute .tar.gz path");
  }
  if (existsSync(input.outputPath)) throw new Error("Output archive already exists");
  if (input.manifest.formatVersion !== CONTENT_SYNC_FORMAT_VERSION) {
    throw new Error(`Unsupported content package version: ${input.manifest.formatVersion}`);
  }
  const media = input.media ?? [];
  for (const member of media) assertSafeMediaPath(member.path);
  sortedUnique(media.map(({ path }) => path));

  const temporaryDirectory = mkdtempSync(join(tmpdir(), "taskedin-content-package-"));
  try {
    const packageRoot = join(temporaryDirectory, "package");
    mkdirSync(packageRoot, { mode: 0o700 });
    const recordsBytes = `${canonicalStringify(input.records)}\n`;
    const referencesBytes = `${canonicalStringify(input.references)}\n`;
    const memberSha256: Record<string, string> = {
      "records.json": sha256Hex(recordsBytes),
      "references.json": sha256Hex(referencesBytes)
    };
    for (const member of media) memberSha256[member.path] = sha256Hex(member.bytes);
    const manifest: ContentSyncManifestV1 = {
      ...input.manifest,
      selectedNaturalKeys: [...input.manifest.selectedNaturalKeys].sort(),
      exclusions: [...input.manifest.exclusions].sort(),
      memberSha256: Object.fromEntries(
        Object.entries(memberSha256).sort(([a], [b]) => a.localeCompare(b))
      )
    };
    const manifestBytes = `${canonicalStringify(manifest)}\n`;
    memberSha256["manifest.json"] = sha256Hex(manifestBytes);

    writeExclusive(join(packageRoot, "manifest.json"), manifestBytes);
    writeExclusive(join(packageRoot, "records.json"), recordsBytes);
    writeExclusive(join(packageRoot, "references.json"), referencesBytes);
    for (const member of media) {
      writeExclusive(join(packageRoot, ...member.path.split("/")), member.bytes);
    }
    const checksumLines = Object.entries(memberSha256)
      .sort(([left], [right]) => left.localeCompare(right))
      .map(([path, hash]) => `${hash}  ${path}`)
      .join("\n");
    writeExclusive(join(packageRoot, "checksums.sha256"), `${checksumLines}\n`);

    const members = sortedUnique([...REQUIRED_MEMBERS, ...media.map(({ path }) => path)]);
    const archivePath = join(temporaryDirectory, "content.tar.gz");
    runTar(["-czf", archivePath, "-C", packageRoot, ...members]);
    const listed = runTar(["-tzf", archivePath]).trimEnd().split(/\r?\n/u).filter(Boolean);
    if (JSON.stringify(sortedUnique(listed)) !== JSON.stringify(members)) {
      throw new Error("Created archive member list differs from the declared members");
    }
    copyFileSync(archivePath, input.outputPath, constants.COPYFILE_EXCL);
    const bytes = readFileSync(input.outputPath);
    return { path: input.outputPath, sha256: sha256Hex(bytes), size: bytes.byteLength, members };
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
};

const assertArchiveMemberTypes = (archivePath: string, count: number) => {
  const verboseLines = runTar(["-tvzf", archivePath]).trimEnd().split(/\r?\n/u).filter(Boolean);
  if (verboseLines.length !== count || verboseLines.some((line) => line[0] !== "-")) {
    throw new Error("Archive members must be regular files; symlinks are forbidden");
  }
};

const parseChecksums = (text: string): Map<string, string> => {
  const result = new Map<string, string>();
  for (const line of text.trimEnd().split(/\r?\n/u)) {
    const match = /^([a-f0-9]{64}) {2}(.+)$/u.exec(line);
    if (!match || isUnsafePath(match[2]!)) throw new Error("Invalid checksum manifest");
    if (result.has(match[2]!)) throw new Error("Duplicate checksum entry");
    result.set(match[2]!, match[1]!);
  }
  return result;
};

export const readContentArchive = async (archivePath: string): Promise<VerifiedArchive> => {
  const absolutePath = resolve(archivePath);
  const info = lstatSync(absolutePath);
  if (!info.isFile() || info.isSymbolicLink())
    throw new Error("Content archive must be a regular file");
  const members = runTar(["-tzf", absolutePath]).trimEnd().split(/\r?\n/u).filter(Boolean);
  if (members.some(isUnsafePath)) throw new Error("Archive contains an unsafe member path");
  const sortedMembers = sortedUnique(members);
  for (const required of REQUIRED_MEMBERS) {
    if (!sortedMembers.includes(required)) throw new Error(`Archive is missing ${required}`);
  }
  if (
    sortedMembers.some(
      (member) => !REQUIRED_MEMBERS.includes(member) && !member.startsWith("media/")
    )
  ) {
    throw new Error("Archive contains an undeclared member");
  }
  assertArchiveMemberTypes(absolutePath, sortedMembers.length);

  const temporaryDirectory = mkdtempSync(join(tmpdir(), "taskedin-content-read-"));
  try {
    runTar([
      "-xzf",
      absolutePath,
      "-C",
      temporaryDirectory,
      "--no-same-owner",
      "--no-same-permissions"
    ]);
    const checksums = parseChecksums(
      readFileSync(join(temporaryDirectory, "checksums.sha256"), "utf8")
    );
    const checksummedMembers = sortedMembers.filter((member) => member !== "checksums.sha256");
    if (JSON.stringify([...checksums.keys()].sort()) !== JSON.stringify(checksummedMembers)) {
      throw new Error("Archive checksum declarations do not exactly match members");
    }
    for (const [member, expected] of checksums) {
      const bytes = readFileSync(join(temporaryDirectory, ...member.split("/")));
      if (sha256Hex(bytes) !== expected) throw new Error(`Archive checksum mismatch: ${member}`);
    }
    const manifest = JSON.parse(
      readFileSync(join(temporaryDirectory, "manifest.json"), "utf8")
    ) as ContentSyncManifestV1;
    if (manifest.formatVersion !== CONTENT_SYNC_FORMAT_VERSION) {
      throw new Error(`Unsupported content package version: ${String(manifest.formatVersion)}`);
    }
    for (const [member, expected] of Object.entries(manifest.memberSha256)) {
      if (member === "manifest.json" || checksums.get(member) !== expected) {
        throw new Error(`Manifest member checksum mismatch: ${member}`);
      }
    }
    const records = JSON.parse(readFileSync(join(temporaryDirectory, "records.json"), "utf8"));
    const references = JSON.parse(
      readFileSync(join(temporaryDirectory, "references.json"), "utf8")
    );
    const media = new Map<string, Uint8Array>();
    for (const member of sortedMembers.filter((value) => value.startsWith("media/"))) {
      media.set(member, readFileSync(join(temporaryDirectory, ...member.split("/"))));
    }
    return {
      path: absolutePath,
      members: sortedMembers,
      manifest,
      records,
      references,
      media,
      archiveSha256: sha256Hex(readFileSync(absolutePath))
    };
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
};
