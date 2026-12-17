import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  constants,
  chmodSync,
  copyFileSync,
  existsSync,
  lstatSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, isAbsolute, join, resolve, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT_FILES = new Set([
  ".dockerignore",
  "eslint.config.mjs",
  "package.json",
  "pnpm-lock.yaml",
  "pnpm-workspace.yaml",
  "tsconfig.base.json",
  "tsconfig.json"
]);
const REQUIRED_INFRASTRUCTURE_FILES = new Set([
  "infrastructure/scripts/next-security-headers.mjs",
  "infrastructure/scripts/same-origin-proxy-config.mjs",
  "infrastructure/scripts/build-public-style-assets.mjs",
  "infrastructure/scripts/run-next-with-root-env.mjs",
  "infrastructure/scripts/root-environment-path.mjs"
]);
// Only the reviewed Next route may cross the private directory exclusion.
const PRIVATE_PREVIEW_FILES = new Set([
  "apps/public-website/src/app/admin-preview/private/page.tsx",
  "apps/public-website/src/app/admin-preview/private/private-preview.client.tsx",
  "apps/public-website/src/app/admin-preview/private/render-private-page.tsx",
  "apps/public-website/src/app/admin-preview/private/private-preview.test.ts"
]);
const EXCLUDED_SEGMENTS = new Set([
  ".git",
  ".next",
  ".turbo",
  "build",
  ".cache",
  "coverage",
  "dist",
  "generated",
  "local-uploads",
  "node_modules",
  "output",
  "private",
  "temp",
  "tmp",
  "tools-private",
  "user-data",
  "userdata",
  "uploads"
]);

const hasUnsafePathSyntax = (path) => {
  if (typeof path !== "string" || path.length === 0 || /[\x00-\x1f\x7f]/u.test(path)) return true;
  if (path.includes("\\") || path.startsWith("/") || /^[A-Za-z]:/u.test(path)) return true;
  const parts = path.split("/");
  return parts.some((part) => part === "" || part === "." || part === "..");
};

const isSecretLikePath = (path) => {
  const name = path.split("/").at(-1)?.toLowerCase() ?? "";
  return (
    name.startsWith(".env") ||
    /(?:^|[._-])(secret|secrets|credential|credentials)(?:[._-]|$)/u.test(name) ||
    /^(?:id_rsa|id_ed25519)(?:\.pub)?$/u.test(name) ||
    /\.(?:key|pem|p12|pfx)$/u.test(name)
  );
};

const isPublishableSourceRoot = (path) =>
  path.startsWith("apps/") ||
  path.startsWith("packages/") ||
  path.startsWith("infrastructure/self-hosted/") ||
  REQUIRED_INFRASTRUCTURE_FILES.has(path);

export const isAllowedReleasePath = (path) => {
  if (hasUnsafePathSyntax(path) || isSecretLikePath(path)) return false;
  if (PRIVATE_PREVIEW_FILES.has(path)) return true;
  const lower = path.toLowerCase();
  const parts = lower.split("/");
  if (parts.some((part) => EXCLUDED_SEGMENTS.has(part))) return false;
  if (parts.includes("logs") && !/^apps\/[^/]+\/src\/.+\/[^/]+$/u.test(lower)) return false;
  if (
    lower.endsWith(".md") ||
    lower.endsWith(".markdown") ||
    lower.endsWith(".log") ||
    lower.endsWith(".tsbuildinfo")
  )
    return false;
  if (ROOT_FILES.has(path)) return true;
  return isPublishableSourceRoot(path);
};

const run = (command, args, cwd, options = {}) =>
  execFileSync(command, args, {
    cwd,
    encoding: Object.hasOwn(options, "encoding") ? options.encoding : "utf8",
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "pipe"]
  });

const splitNull = (value) => value.split("\0").filter(Boolean);

const indexEntries = (repoPath) =>
  splitNull(run("git", ["ls-files", "-z", "--stage"], repoPath)).map((entry) => {
    const match = /^(\d{6}) [0-9a-f]+ \d+\t([\s\S]+)$/u.exec(entry);
    if (!match) throw new Error("Git returned an invalid tracked-file record");
    return { mode: match[1], path: match[2] };
  });

const committedEntries = (repoPath, commit) =>
  splitNull(run("git", ["ls-tree", "-r", "-z", commit], repoPath)).map((entry) => {
    const match = /^(\d{6}) blob ([0-9a-f]+)\t([\s\S]+)$/u.exec(entry);
    if (!match) throw new Error("Git returned a non-file or invalid committed record");
    return { mode: match[1], object: match[2], path: match[3] };
  });

const assertCleanPublishableFiles = (repoPath, commit) => {
  const changed = new Set([
    ...splitNull(run("git", ["diff", "--name-only", "-z", commit, "--"], repoPath)),
    ...splitNull(run("git", ["diff", "--cached", "--name-only", "-z", commit, "--"], repoPath))
  ]);
  const dirty = [...changed].filter(isAllowedReleasePath).sort();
  if (dirty.length > 0) {
    throw new Error(`Dirty publishable tracked source: ${dirty.join(", ")}`);
  }
};

const assertSafeWorkingTreeFile = (repository, entry, indexByPath) => {
  let current = repository;
  for (const part of entry.path.split("/").slice(0, -1)) {
    current = join(current, part);
    const info = lstatSync(current);
    if (info.isSymbolicLink()) {
      throw new Error(`Release member ancestor is a symlink or reparse point: ${entry.path}`);
    }
    const canonical = realpathSync(current);
    if (canonical !== repository && !canonical.startsWith(`${repository}${sep}`)) {
      throw new Error(`Release member ancestor escapes repository: ${entry.path}`);
    }
  }
  const target = join(repository, ...entry.path.split("/"));
  const info = lstatSync(target);
  if (!info.isFile() || info.isSymbolicLink()) {
    throw new Error(`Release member is not a regular file: ${entry.path}`);
  }
  const indexed = indexByPath.get(entry.path);
  if (!indexed || indexed.mode !== entry.mode) {
    throw new Error(`Release member mode does not match HEAD: ${entry.path}`);
  }
  if (process.platform !== "win32") {
    const executable = (info.mode & 0o111) !== 0;
    if (executable !== (entry.mode === "100755")) {
      throw new Error(`Working tree mode does not match HEAD: ${entry.path}`);
    }
  }
  const workingObject = run(
    "git",
    ["hash-object", `--path=${entry.path}`, "--", entry.path],
    repository
  ).trim();
  if (workingObject !== entry.object) {
    throw new Error(`Working tree bytes do not match HEAD: ${entry.path}`);
  }
};

const validateMembers = (members, expected) => {
  if (members.some(hasUnsafePathSyntax)) throw new Error("Archive contains an unsafe member path");
  const sorted = [...members].sort();
  if (
    new Set(members).size !== members.length ||
    JSON.stringify(sorted) !== JSON.stringify(expected)
  ) {
    throw new Error("Archive member list does not exactly match selected source files");
  }
};

export const createReleaseArchive = ({ repoPath, outputPath }) => {
  if (typeof repoPath !== "string") throw new Error("Repository path is required");
  if (
    typeof outputPath !== "string" ||
    !isAbsolute(outputPath) ||
    !outputPath.endsWith(".tar.gz")
  ) {
    throw new Error("Output must be a new absolute .tar.gz path");
  }
  if (existsSync(outputPath) || existsSync(`${outputPath}.json`)) {
    throw new Error("Output or adjacent manifest already exists");
  }

  const repository = realpathSync(resolve(repoPath));
  const gitRoot = realpathSync(run("git", ["rev-parse", "--show-toplevel"], repository).trim());
  if (repository !== gitRoot) throw new Error("Repository path must be the Git worktree root");
  if (realpathSync(dirname(outputPath)) !== realpathSync(dirname(resolve(outputPath)))) {
    throw new Error("Output parent must resolve without symlinks");
  }

  const commit = run("git", ["rev-parse", "HEAD"], repository).trim();
  const index = indexEntries(repository);
  const committed = committedEntries(repository, commit);
  const trackedSecrets = [...index, ...committed]
    .map(({ path }) => path)
    .filter((path) => isPublishableSourceRoot(path) && isSecretLikePath(path))
    .filter((path, position, paths) => paths.indexOf(path) === position)
    .sort();
  if (trackedSecrets.length > 0) {
    throw new Error(`Secret-like tracked path is forbidden: ${trackedSecrets.join(", ")}`);
  }
  const selected = committed.filter(({ path }) => isAllowedReleasePath(path));
  if (selected.length === 0) throw new Error("No release files were selected");
  const symlink = selected.find(({ mode }) => mode === "120000");
  if (symlink) throw new Error(`Tracked symlink is forbidden: ${symlink.path}`);
  const files = selected.map(({ path }) => path).sort();
  assertCleanPublishableFiles(repository, commit);
  const indexByPath = new Map(index.map((entry) => [entry.path, entry]));
  for (const entry of selected) {
    assertSafeWorkingTreeFile(repository, entry, indexByPath);
  }

  const temporaryDirectory = mkdtempSync(join(tmpdir(), "taskedin-release-archive-"));
  try {
    const listPath = join(temporaryDirectory, "members.txt");
    const archivePath = join(temporaryDirectory, "release.tar.gz");
    const sourcePath = join(temporaryDirectory, "source");
    mkdirSync(sourcePath, { mode: 0o700 });
    for (const entry of selected) {
      const target = join(sourcePath, ...entry.path.split("/"));
      mkdirSync(dirname(target), { recursive: true, mode: 0o700 });
      const content = run("git", ["cat-file", "blob", entry.object], repository, {
        encoding: null
      });
      writeFileSync(target, content, { flag: "wx", mode: entry.mode === "100755" ? 0o755 : 0o644 });
      chmodSync(target, entry.mode === "100755" ? 0o755 : 0o644);
    }
    writeFileSync(listPath, `${files.join("\n")}\n`, { encoding: "utf8", flag: "wx", mode: 0o600 });
    run(
      "tar",
      ["--format=ustar", "-czf", archivePath, "-C", sourcePath, "--no-recursion", "-T", listPath],
      repository
    );
    const listed = run("tar", ["-tzf", archivePath], repository).trimEnd().split(/\r?\n/u);
    validateMembers(listed, files);

    const archive = readFileSync(archivePath);
    const metadata = {
      commit,
      sha256: createHash("sha256").update(archive).digest("hex"),
      fileCount: files.length,
      size: archive.byteLength
    };
    copyFileSync(archivePath, outputPath, constants.COPYFILE_EXCL);
    try {
      writeFileSync(`${outputPath}.json`, `${JSON.stringify(metadata, null, 2)}\n`, {
        encoding: "utf8",
        flag: "wx",
        mode: 0o600
      });
    } catch (error) {
      rmSync(outputPath, { force: true });
      throw error;
    }
    return { ...metadata, files };
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
};

const isDirectRun =
  process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isDirectRun) {
  if (process.argv.length !== 3) {
    console.error(
      `Usage: node ${basename(fileURLToPath(import.meta.url))} <new-absolute-output.tar.gz>`
    );
    process.exitCode = 2;
  } else {
    try {
      const result = createReleaseArchive({ repoPath: process.cwd(), outputPath: process.argv[2] });
      console.log(
        JSON.stringify({
          commit: result.commit,
          sha256: result.sha256,
          fileCount: result.fileCount,
          size: result.size
        })
      );
    } catch (error) {
      console.error(error instanceof Error ? error.message : "Release archive failed");
      process.exitCode = 1;
    }
  }
}
