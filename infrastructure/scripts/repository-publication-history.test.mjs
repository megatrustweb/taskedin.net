import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const policy = join(root, "infrastructure/scripts/repository-publication-policy.mjs");

function fixture(t) {
  const base = join(root, "tmp", "publication-history");
  mkdirSync(base, { recursive: true });
  const repo = mkdtempSync(join(base, "fixture-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  git(repo, "init", "--quiet", "--initial-branch=main");
  git(repo, "config", "core.autocrlf", "false");
  git(repo, "config", "user.name", "Policy Test");
  git(repo, "config", "user.email", "policy-test@example.invalid");
  git(repo, "config", "commit.gpgsign", "false");
  return repo;
}

function git(repo, ...args) {
  return execFileSync("git", args, { cwd: repo, encoding: "utf8" });
}

function write(repo, path, content) {
  mkdirSync(dirname(join(repo, path)), { recursive: true });
  writeFileSync(join(repo, path), content);
}

function commit(repo) {
  git(repo, "add", "--all");
  git(repo, "commit", "--quiet", "-m", "docs(repo): update documentation");
}

function check(repo, ...args) {
  return spawnSync(process.execPath, [policy, "--root", repo, ...args], {
    encoding: "utf8"
  });
}

test("history rejects removed private instruction paths while the default checks the index", (t) => {
  const repo = fixture(t);
  write(repo, "README.md", "# Product\nDeveloper documentation.\n");
  write(repo, "AGENTS.md", "Private fixture instructions.\n");
  write(repo, "apps/backend-api/.env", "PRIVATE_FIXTURE_VALUE=do-not-read-or-print\n");
  commit(repo);
  rmSync(join(repo, "AGENTS.md"));
  rmSync(join(repo, "apps/backend-api/.env"));
  commit(repo);
  assert.equal(check(repo).status, 0);
  const result = check(repo, "--history");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Forbidden historical publication path: AGENTS\.md/u);
  assert.match(result.stderr, /Forbidden historical publication path: apps\/backend-api\/\.env/u);
  assert.doesNotMatch(result.stderr, /do-not-read-or-print/u);
});

test("history rejects removed private prose in an approved historical Markdown blob", (t) => {
  const repo = fixture(t);
  write(repo, "docs/technical/old.md", "# User Working Preferences\nprivate-fixture-prose\n");
  commit(repo);
  rmSync(join(repo, "docs/technical/old.md"));
  write(repo, "README.md", "# Product\nDeveloper documentation.\n");
  commit(repo);
  assert.equal(check(repo).status, 0);
  const result = check(repo, "--history");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Historical documentation.*docs\/technical\/old\.md/u);
  assert.match(result.stderr, /private instruction or execution-plan context/u);
  assert.doesNotMatch(result.stderr, /private-fixture-prose/u);
});

test("history accepts professional documentation across commits and shared Markdown blobs", (t) => {
  const repo = fixture(t);
  write(repo, "README.md", "# Product\nThe API validates browser User-Agent headers.\n");
  write(repo, "docs/technical/architecture.md", "# Architecture\nThe API validates requests.\n");
  commit(repo);
  write(
    repo,
    "apps/backend-api/README.md",
    "# Product\nThe API validates browser User-Agent headers.\n"
  );
  write(repo, "README.md", "# Product\nRead [architecture](docs/technical/architecture.md).\n");
  commit(repo);
  const result = check(repo, "--history");
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /publication policy passed/u);
});

test("history ignores retained private branches that are not ancestors of HEAD", (t) => {
  const repo = fixture(t);
  write(repo, "README.md", "# Product\nDeveloper documentation.\n");
  commit(repo);
  git(repo, "checkout", "--quiet", "-b", "retained-private");
  write(repo, "AGENTS.md", "Private branch fixture.\n");
  write(repo, "README.md", "# User Working Preferences\nPrivate branch fixture.\n");
  commit(repo);
  git(repo, "checkout", "--quiet", "main");
  const result = check(repo, "--history");
  assert.equal(result.status, 0, result.stderr);
});

test("history rejects private ancestors reintroduced by an ours merge with a clean tree", (t) => {
  const repo = fixture(t);
  write(repo, "README.md", "# Product\nDeveloper documentation.\n");
  commit(repo);
  git(repo, "checkout", "--quiet", "-b", "private-ancestor");
  write(repo, "AGENTS.md", "Private fixture.\n");
  write(repo, "README.md", "# User Working Preferences\nPrivate fixture.\n");
  commit(repo);
  git(repo, "checkout", "--quiet", "main");
  git(
    repo,
    "merge",
    "--quiet",
    "--strategy=ours",
    "-m",
    "merge(repo): integrate changes",
    "private-ancestor"
  );
  assert.equal(check(repo).status, 0);
  const result = check(repo, "--history");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Forbidden historical publication path: AGENTS\.md/u);
  assert.match(result.stderr, /Historical documentation.*README\.md/u);
});

test("history fails closed when shallow history prevents a complete ancestor check", (t) => {
  const repo = fixture(t);
  write(repo, "README.md", "# Product\nDeveloper documentation.\n");
  commit(repo);
  write(repo, "README.md", "# Product\nUpdated developer documentation.\n");
  commit(repo);
  const shallow = join(repo, "shallow");
  git(repo, "clone", "--quiet", "--depth=1", "--no-local", repo, shallow);
  assert.equal(check(shallow).status, 0);
  const result = check(shallow, "--history");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /complete, non-shallow history/u);
});

test("history bounds historical Markdown content before reading oversized blobs", (t) => {
  const repo = fixture(t);
  write(repo, "README.md", "x".repeat(2 * 1024 * 1024 + 1));
  commit(repo);
  write(repo, "README.md", "# Product\nDeveloper documentation.\n");
  commit(repo);
  const result = check(repo, "--history");
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Historical documentation exceeds.*size limit/u);
});
