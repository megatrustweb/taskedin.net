import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import process from "node:process";
import test from "node:test";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const script = join(root, "infrastructure/scripts/commit-message-policy.mjs");
const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
const git = (repo, ...args) =>
  execFileSync("git", args, {
    cwd: repo,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  }).trim();
const fixture = (t) => {
  const base = join(root, "tmp", "commit-message-policy");
  mkdirSync(base, { recursive: true });
  const repo = mkdtempSync(join(base, "fixture-"));
  t.after(() => rmSync(repo, { recursive: true, force: true }));
  git(repo, "init", "--quiet");
  git(repo, "config", "user.name", "Policy Fixture");
  git(repo, "config", "user.email", "fixture@example.invalid");
  return repo;
};
const messageFile = (repo, message) => {
  const path = join(repo, "message.txt");
  writeFileSync(path, message);
  return path;
};

test("accepts scoped imperative Conventional Commit titles with an optional body and breaking marker", (t) => {
  const repo = fixture(t);
  for (const subject of [
    "feat(public): add bilingual hero content",
    "fix(admin): preserve session state",
    "perf(api): reduce public route queries",
    "refactor(worker): extract retry policy",
    "test(database): cover migration invariants",
    "docs(cms): document template snapshots",
    "docs(deploy): clarify public SSH key file permissions",
    "docs(qa): explain production Lighthouse prerequisites",
    "build(media): compile shared media assets",
    "ci(infra): validate release archives",
    "chore(deps): update runtime dependencies",
    "revert(auth): restore secure session expiry",
    "merge(repo): integrate validated staging changes",
    "fix(security): reject malformed requests",
    "test(qa): verify accessibility controls",
    "chore(operations): rotate deployment identity",
    "fix(deploy): preserve previous image selection",
    "docs: add development instructions",
    "docs: update .env.example for local development",
    "chore(repo): update .gitignore patterns",
    "test(qa): use test:e2e fixtures",
    "feat(api)!: require optimistic versions",
    "fix(api): bound browser Accept-Language headers"
  ]) {
    const result = run("--file", messageFile(repo, `${subject}\n\nExplain the behavior.\n`));
    assert.equal(result.status, 0, `${subject}: ${result.stderr}`);
  }
});

test("rejects malformed titles, unsupported scopes and descriptions without an imperative action", (t) => {
  const repo = fixture(t);
  for (const subject of [
    "",
    "Fix(api): reject invalid requests",
    "fix(API): reject invalid requests",
    "feature(api): add a route",
    "fix(unknown): reject invalid requests",
    "fix(api):reject invalid requests",
    "fix(api): Reject invalid requests",
    "fix(api): fixed invalid requests",
    "fix(api): adds validation",
    "docs: updated API docs",
    "chore: miscellaneous changes",
    "fix(api): reject invalid requests.",
    "fix(api):  reject invalid requests",
    " fix(api): reject invalid requests",
    "fix(api): reject invalid requests ",
    "fix(api): add ملاحظات",
    "fix(api): add\tvalidation",
    "fix(api): add " + "a".repeat(100),
    "docs(repo): add private workflow instructions",
    "docs(repo): update WORKSPACE.md instructions",
    "docs(repo): add local automation rules",
    "docs(repo): record .workspace progress"
  ]) {
    const result = run("--file", messageFile(repo, subject));
    assert.equal(result.status, 1, subject);
    assert.match(result.stderr, /commit|title|subject|description|length/i, subject);
  }
});

test("external release terms match literal names without exposing them in diagnostics", (t) => {
  const repo = fixture(t);
  const check = (subject) =>
    spawnSync(process.execPath, [script, "--file", messageFile(repo, subject)], {
      encoding: "utf8",
      env: { ...process.env, PUBLICATION_RESTRICTED_TERMS: "Orbit+Lab,\n North-Office " }
    });
  for (const subject of ["docs: add orbit+lab", "docs: add NORTH-OFFICE"]) {
    const result = check(subject);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /private automation context/u);
    assert.doesNotMatch(result.stderr, /orbit|office/iu);
  }
  assert.equal(check("docs: add OrbitLab").status, 0);
});

test("enforces the configured maximum subject length and rejects invalid configuration", (t) => {
  const repo = fixture(t);
  const file = messageFile(repo, "fix(api): reject invalid requests");
  assert.equal(run("--file", file, "--max-length", "33").status, 0);
  assert.equal(run("--file", file, "--max-length", "32").status, 1);
  for (const value of ["NaN", "0", "-1", "100.5", "100;echo bad"]) {
    assert.equal(run("--file", file, "--max-length", value).status, 1, value);
  }
});

test("checks every title in a supplied Git range and excludes commits outside it", (t) => {
  const repo = fixture(t);
  git(repo, "commit", "--allow-empty", "--quiet", "-m", "legacy title");
  const base = git(repo, "rev-parse", "HEAD");
  git(repo, "commit", "--allow-empty", "--quiet", "-m", "fix(api): reject invalid requests");
  const valid = git(repo, "rev-parse", "HEAD");
  git(repo, "commit", "--allow-empty", "--quiet", "-m", "Bad title");
  const bad = git(repo, "rev-parse", "HEAD");
  const failed = run("--root", repo, "--range", `${base}..HEAD`);
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, new RegExp(bad.slice(0, 12)));
  assert.equal(failed.stderr.includes(base.slice(0, 12)), false);
  assert.equal(run("--root", repo, "--range", `${base}..${valid}`).status, 0);
});

test("default checks the latest commit and an empty range passes without claiming checked commits", (t) => {
  const repo = fixture(t);
  git(repo, "commit", "--allow-empty", "--quiet", "-m", "legacy title");
  git(repo, "commit", "--allow-empty", "--quiet", "-m", "fix(api): reject invalid requests");
  assert.equal(run("--root", repo).status, 0);
  const empty = run("--root", repo, "--range", "HEAD..HEAD");
  assert.equal(empty.status, 0);
  assert.match(empty.stdout, /0 commit/i);
});

test("rejects range option and shell injection without creating files or changing repository config", (t) => {
  const repo = fixture(t);
  git(repo, "commit", "--allow-empty", "--quiet", "-m", "fix(api): reject invalid requests");
  const marker = join(repo, "injected.txt");
  for (const range of [
    "--all",
    "HEAD --all",
    `HEAD; echo injected > ${marker}`,
    "HEAD\n--all",
    "$(touch injected.txt)",
    "`touch injected.txt`",
    "HEAD:package.json",
    "missing..HEAD"
  ]) {
    const result = run("--root", repo, "--range", range);
    assert.equal(result.status, 1, range);
    assert.match(result.stderr, /range|revision/i, range);
  }
  assert.equal(existsSync(marker), false);
  assert.equal(git(repo, "rev-list", "--count", "HEAD"), "1");
});

test("refuses ambiguous input modes and unknown options", (t) => {
  const repo = fixture(t);
  const file = messageFile(repo, "fix(api): reject invalid requests");
  for (const args of [
    ["--file", file, "--range", "HEAD"],
    ["--unknown"],
    ["--file"],
    ["--range"]
  ]) {
    assert.equal(run(...args).status, 1);
  }
});
