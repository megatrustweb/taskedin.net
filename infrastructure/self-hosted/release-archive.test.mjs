import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { gunzipSync } from "node:zlib";
import { evaluateRepositoryPublication } from "../scripts/repository-publication-policy.mjs";
import { createReleaseArchive, isAllowedReleasePath } from "./release-archive.mjs";

const runGit = (repo, ...args) =>
  execFileSync("git", args, { cwd: repo, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });

const write = (repo, path, content = path) => {
  const target = join(repo, ...path.split("/"));
  mkdirSync(join(target, ".."), { recursive: true });
  writeFileSync(target, content);
};

const createRepository = (t) => {
  const repo = mkdtempSync(join(tmpdir(), "taskedin-release-fixture-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  runGit(repo, "init", "--quiet");
  runGit(repo, "config", "user.email", "fixture@example.invalid");
  runGit(repo, "config", "user.name", "Release Fixture");
  for (const path of [
    ".dockerignore",
    ".env.example",
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "tsconfig.base.json",
    "eslint.config.mjs",
    "apps/backend-api/src/main.ts",
    "packages/database/prisma/migrations/001_init/migration.sql",
    "packages/database/prisma/seed/assets/logo.png",
    "infrastructure/self-hosted/compose.yml"
  ]) {
    write(repo, path);
  }
  runGit(repo, "add", ".");
  runGit(repo, "commit", "--quiet", "-m", "fixture");
  return repo;
};

test("source archive uses bounded USTAR headers for long source paths", (t) => {
  const repo = createRepository(t);
  const path = `apps/backend-api/src/${"domain/".repeat(12)}handler.ts`;
  write(repo, path, "export {};\n");
  runGit(repo, "add", ".");
  runGit(repo, "commit", "--quiet", "-m", "test(api): cover long source paths");
  const output = join(repo, "release.tar.gz");
  const result = createReleaseArchive({ repoPath: repo, outputPath: output });
  const bytes = gunzipSync(readFileSync(output));
  let files = 0;
  for (let offset = 0; offset + 512 <= bytes.length; ) {
    const header = bytes.subarray(offset, offset + 512);
    if (header.every((value) => value === 0)) break;
    assert.equal(header.subarray(257, 263).toString(), "ustar\0");
    assert.ok([0, 48].includes(header[156]), "Only ordinary USTAR members are accepted");
    const size = Number.parseInt(
      header.subarray(124, 136).toString().replaceAll("\0", "").trim(),
      8
    );
    assert.ok(Number.isSafeInteger(size) && size >= 0);
    offset += 512 + Math.ceil(size / 512) * 512;
    files += 1;
  }
  assert.equal(files, result.fileCount);
});

test("allowlist accepts only required source roots and root build configuration", () => {
  for (const path of [
    ".dockerignore",
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "tsconfig.base.json",
    "eslint.config.mjs",
    "apps/public-website/src/app/page.tsx",
    "apps/backend-api/src/common/cache/public-read-cache.module.ts",
    "packages/database/prisma/migrations/001_init/migration.sql",
    "packages/database/prisma/seed/assets/home/hero.webp",
    "infrastructure/scripts/same-origin-proxy-config.mjs",
    "infrastructure/scripts/build-public-style-assets.mjs",
    "infrastructure/scripts/run-next-with-root-env.mjs",
    "infrastructure/scripts/root-environment-path.mjs",
    "infrastructure/self-hosted/compose.yml"
  ]) {
    assert.equal(isAllowedReleasePath(path), true, path);
  }
});

test("allowlist rejects secrets, private prose, user data and generated output in any case", () => {
  for (const path of [
    ".env",
    ".ENV.EXAMPLE",
    "apps/backend-api/.env.production",
    "packages/x/nested/.EnV.local",
    ".git/config",
    "docs/deployment.md",
    "private/notes.md",
    "apps/public-website/README.MD",
    "apps/public-website/notes.Markdown",
    "packages/x/private/operator.txt",
    "packages/x/userdata/export.json",
    "packages/x/user-data/export.json",
    "packages/database/local-uploads/user.png",
    "apps/backend-api/logs/app.log",
    "apps/backend-api/node_modules/x.js",
    "apps/public-website/.next/server.js",
    "packages/database/build/index.js",
    "apps/backend-api/dist/main.js",
    "packages/x/generated/client.js",
    "apps/backend-api/.cache/item",
    "packages/x/file.tsbuildinfo",
    "infrastructure/self-hosted/tmp/key",
    "infrastructure/self-hosted/output/release.tar.gz",
    "infrastructure/self-hosted/tools-private/deploy.sh",
    "infrastructure/scripts/another-helper.mjs",
    "apps/backend-api/src/control\nname.ts",
    "../apps/backend-api/src/main.ts",
    "/apps/backend-api/src/main.ts",
    "apps\\backend-api\\src\\main.ts"
  ]) {
    assert.equal(isAllowedReleasePath(path), false, path);
  }
});

test("includes application source log routes while excluding runtime logs and documentation", (t) => {
  const repo = createRepository(t);
  const routes = [
    "apps/admin-dashboard/src/app/(protected)/odoo/logs/page.tsx",
    "apps/admin-dashboard/src/app/(protected)/system/logs/page.tsx"
  ];
  const excluded = [
    "apps/backend-api/logs/report.json",
    "apps/backend-api/src/logs/runtime.log",
    "packages/database/src/logs/report.json",
    "docs/technical/architecture.md",
    "apps/admin-dashboard/src/logs/README.md"
  ];
  for (const path of [...routes, ...excluded]) write(repo, path);
  runGit(repo, "add", ".");
  runGit(repo, "commit", "--quiet", "-m", "test(admin): cover log route archive inclusion");
  const result = createReleaseArchive({ repoPath: repo, outputPath: join(repo, "release.tar.gz") });
  for (const path of routes) assert.ok(result.files.includes(path), path);
  for (const path of excluded) assert.equal(result.files.includes(path), false, path);
});

test("creates and validates an archive containing exactly committed allowlisted files", (t) => {
  const repo = createRepository(t);
  write(repo, "apps/backend-api/src/untracked.ts", "untracked");
  write(repo, "docs/private.md", "private");
  const output = join(repo, "release.tar.gz");

  const result = createReleaseArchive({ repoPath: repo, outputPath: output });
  const members = execFileSync("tar", ["-tzf", output], { encoding: "utf8" })
    .trim()
    .split(/\r?\n/)
    .sort();

  assert.deepEqual(members, result.files);
  assert.equal(members.includes("apps/backend-api/src/untracked.ts"), false);
  assert.equal(members.includes(".env.example"), false);
  assert.equal(
    members.some((path) => path.toLowerCase().endsWith(".md")),
    false
  );
  assert.match(result.commit, /^[0-9a-f]{40}$/);
  assert.match(result.sha256, /^[0-9a-f]{64}$/);
  assert.equal(result.fileCount, result.files.length);
  assert.equal(result.size, readFileSync(output).byteLength);

  const manifest = JSON.parse(readFileSync(`${output}.json`, "utf8"));
  assert.deepEqual(manifest, {
    commit: result.commit,
    sha256: result.sha256,
    fileCount: result.fileCount,
    size: result.size
  });
});

test("approved technical documentation passes publication policy but stays outside the runtime archive", (t) => {
  const repo = createRepository(t);
  write(
    repo,
    ".env.example",
    "PASSWORD_RESET_TOKEN_SECRET=replace-with-a-dedicated-32-character-minimum-secret\n"
  );
  write(repo, "README.md", "# Fixture\n");
  write(repo, "apps/backend-api/README.md", "# Backend API\n");
  write(repo, "docs/technical/product.md", "# Product\n");
  runGit(
    repo,
    "add",
    ".env.example",
    "README.md",
    "apps/backend-api/README.md",
    "docs/technical/product.md"
  );
  runGit(repo, "commit", "--quiet", "-m", "docs(api): document backend runtime boundary");

  const tracked = runGit(repo, "ls-files").trim().split(/\r?\n/u);
  assert.deepEqual(
    evaluateRepositoryPublication({
      environmentExample: readFileSync(join(repo, ".env.example"), "utf8"),
      paths: tracked
    }),
    []
  );

  const output = join(repo, "release.tar.gz");
  const result = createReleaseArchive({ repoPath: repo, outputPath: output });
  assert.equal(result.files.includes("apps/backend-api/src/main.ts"), true);
  assert.equal(
    result.files.some((path) => path.startsWith("docs/")),
    false
  );
  assert.equal(
    result.files.some((path) => path.startsWith("private/")),
    false
  );
  assert.equal(
    result.files.some((path) => path.toLowerCase().endsWith(".md")),
    false
  );
  assert.equal(result.files.includes(".env.example"), false);

  write(repo, "apps/backend-api/.env.production", "JWT_SECRET=fixture-secret\n");
  runGit(repo, "add", "-f", "apps/backend-api/.env.production");
  runGit(repo, "commit", "--quiet", "-m", "tracked secret fixture");
  const unsafeTracked = runGit(repo, "ls-files").trim().split(/\r?\n/u);
  assert.match(
    evaluateRepositoryPublication({
      environmentExample: readFileSync(join(repo, ".env.example"), "utf8"),
      paths: unsafeTracked
    }).join("\n"),
    /apps\/backend-api\/\.env\.production/u
  );
  assert.throws(
    () => createReleaseArchive({ repoPath: repo, outputPath: join(repo, "unsafe.tar.gz") }),
    /secret-like tracked path/i
  );
});

test("refuses overwrite and dirty publishable tracked files without touching existing output", (t) => {
  const repo = createRepository(t);
  const output = join(repo, "release.tar.gz");
  writeFileSync(output, "keep");
  assert.throws(() => createReleaseArchive({ repoPath: repo, outputPath: output }), /exists/i);
  assert.equal(readFileSync(output, "utf8"), "keep");

  const freshOutput = join(repo, "fresh.tar.gz");
  write(repo, "apps/backend-api/src/main.ts", "dirty");
  assert.throws(
    () => createReleaseArchive({ repoPath: repo, outputPath: freshOutput }),
    /dirty publishable tracked/i
  );
});

test("explicitly refuses tracked secret-like paths even when Git tracks them", (t) => {
  const repo = createRepository(t);
  write(repo, "apps/backend-api/.env.example", "SECRET=value");
  runGit(repo, "add", "-f", "apps/backend-api/.env.example");
  runGit(repo, "commit", "--quiet", "-m", "tracked secret-like fixture");
  assert.throws(
    () => createReleaseArchive({ repoPath: repo, outputPath: join(repo, "release.tar.gz") }),
    /secret-like tracked path/i
  );
});

test("refuses a secret-like path in captured HEAD when its deletion is staged", (t) => {
  const repo = createRepository(t);
  write(repo, "apps/backend-api/.env.production", "SECRET=value");
  runGit(repo, "add", "-f", "apps/backend-api/.env.production");
  runGit(repo, "commit", "--quiet", "-m", "committed secret-like fixture");
  runGit(repo, "rm", "--quiet", "apps/backend-api/.env.production");

  assert.throws(
    () => createReleaseArchive({ repoPath: repo, outputPath: join(repo, "release.tar.gz") }),
    /secret-like tracked path/i
  );
});

test("refuses tracked symlinks instead of following or archiving them", (t) => {
  const repo = createRepository(t);
  const blob = runGit(repo, "rev-parse", "HEAD:apps/backend-api/src/main.ts").trim();
  runGit(
    repo,
    "update-index",
    "--add",
    "--cacheinfo",
    `120000,${blob},apps/backend-api/src/link.ts`
  );
  runGit(repo, "commit", "--quiet", "-m", "tracked symlink fixture");
  assert.throws(
    () => createReleaseArchive({ repoPath: repo, outputPath: join(repo, "release.tar.gz") }),
    /symlink/i
  );
});

test("refuses a selected file reached through a symlink or junction ancestor", (t) => {
  const repo = createRepository(t);
  const external = mkdtempSync(join(tmpdir(), "taskedin-release-external-"));
  t.after(() => rmSync(external, { recursive: true, force: true }));
  writeFileSync(join(external, "main.ts"), "outside repository");
  rmSync(join(repo, "apps/backend-api/src"), { recursive: true, force: true });
  symlinkSync(
    external,
    join(repo, "apps/backend-api/src"),
    process.platform === "win32" ? "junction" : "dir"
  );
  runGit(repo, "update-index", "--assume-unchanged", "apps/backend-api/src/main.ts");

  assert.throws(
    () => createReleaseArchive({ repoPath: repo, outputPath: join(repo, "release.tar.gz") }),
    /ancestor.*(?:symlink|reparse)/i
  );
});

test("refuses hidden working-tree byte changes marked assume-unchanged", (t) => {
  const repo = createRepository(t);
  runGit(repo, "update-index", "--assume-unchanged", "apps/backend-api/src/main.ts");
  write(repo, "apps/backend-api/src/main.ts", "hidden uncommitted bytes");
  assert.equal(runGit(repo, "diff", "--name-only", "HEAD", "--").trim(), "");

  assert.throws(
    () => createReleaseArchive({ repoPath: repo, outputPath: join(repo, "release.tar.gz") }),
    /working tree.*HEAD/i
  );
});

test("refuses hidden working-tree byte changes marked skip-worktree", (t) => {
  const repo = createRepository(t);
  runGit(repo, "update-index", "--skip-worktree", "apps/backend-api/src/main.ts");
  write(repo, "apps/backend-api/src/main.ts", "skip-worktree uncommitted bytes");
  assert.equal(runGit(repo, "diff", "--name-only", "HEAD", "--").trim(), "");

  assert.throws(
    () => createReleaseArchive({ repoPath: repo, outputPath: join(repo, "release.tar.gz") }),
    /working tree.*HEAD/i
  );
});

test("requires a new absolute tar.gz output path", (t) => {
  const repo = createRepository(t);
  for (const outputPath of ["release.tar.gz", join(repo, "release.zip"), repo]) {
    assert.throws(() => createReleaseArchive({ repoPath: repo, outputPath }), /output/i);
  }
});
