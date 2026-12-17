import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const git = (repo, ...args) =>
  execFileSync("git", args, {
    cwd: repo,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  }).trim();
const install = (repo) =>
  spawnSync(
    process.execPath,
    [join(root, "infrastructure/scripts/install-commit-message-hook.mjs"), "--root", repo],
    { encoding: "utf8" }
  );
const fixture = (t) => {
  const base = join(root, "tmp", "commit-hook");
  mkdirSync(base, { recursive: true });
  const repo = mkdtempSync(join(base, "fixture-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  git(repo, "init", "--quiet");
  git(repo, "config", "user.name", "Hook Fixture");
  git(repo, "config", "user.email", "fixture@example.invalid");
  const scripts = join(repo, "infrastructure/scripts");
  mkdirSync(scripts, { recursive: true });
  copyFileSync(
    join(root, "infrastructure/scripts/commit-message-policy.mjs"),
    join(scripts, "commit-message-policy.mjs")
  );
  return repo;
};

test("opt-in local hook rejects malformed commits, accepts valid ones and installs idempotently", (t) => {
  const repo = fixture(t);
  const before = readFileSync(join(repo, ".git/config"), "utf8");
  const result = install(repo);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(join(repo, ".git/config"), "utf8"), before);
  assert.equal(install(repo).status, 0);
  const rejected = spawnSync("git", ["commit", "--allow-empty", "--quiet", "-m", "Bad title"], {
    cwd: repo,
    encoding: "utf8"
  });
  assert.notEqual(rejected.status, 0);
  assert.match(rejected.stderr, /commit title/i);
  git(repo, "commit", "--allow-empty", "--quiet", "-m", "fix(api): reject invalid requests");
  assert.equal(git(repo, "rev-list", "--count", "HEAD"), "1");
});

test("refuses to overwrite an existing commit-msg hook", (t) => {
  const repo = fixture(t);
  const hook = join(repo, ".git/hooks/commit-msg");
  writeFileSync(hook, "#!/bin/sh\nexit 0\n");
  const result = install(repo);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /existing.*hook/i);
  assert.equal(readFileSync(hook, "utf8"), "#!/bin/sh\nexit 0\n");
});

test("refuses an existing custom hooks path without changing config or writing hooks there", (t) => {
  const repo = fixture(t);
  git(repo, "config", "--local", "core.hooksPath", "custom-hooks");
  const before = readFileSync(join(repo, ".git/config"), "utf8");
  const result = install(repo);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /hooksPath/i);
  assert.equal(readFileSync(join(repo, ".git/config"), "utf8"), before);
});
