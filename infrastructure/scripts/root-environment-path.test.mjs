import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

import { findRootEnvironmentPath } from "./root-environment-path.mjs";

test("uses the environment file at the current repository root", async (context) => {
  const repositoryRoot = await mkdtemp(join(tmpdir(), "taskedin-root-env-"));
  context.after(() => rm(repositoryRoot, { recursive: true, force: true }));
  const environmentPath = join(repositoryRoot, ".env");
  await writeFile(environmentPath, "NEXT_PUBLIC_API_BASE_URL=/api/v1\n");

  assert.equal(findRootEnvironmentPath(repositoryRoot), environmentPath);
});

test("falls back to the main checkout environment for a linked Git worktree", async (context) => {
  const mainRoot = await mkdtemp(join(tmpdir(), "taskedin-main-root-"));
  context.after(() => rm(mainRoot, { recursive: true, force: true }));
  const repositoryRoot = join(mainRoot, ".worktrees", "performance-recovery");
  const worktreeGitDirectory = join(mainRoot, ".git", "worktrees", "performance-recovery");
  const environmentPath = join(mainRoot, ".env");
  await mkdir(repositoryRoot, { recursive: true });
  await mkdir(worktreeGitDirectory, { recursive: true });
  await writeFile(join(repositoryRoot, ".git"), `gitdir: ${worktreeGitDirectory}\n`);
  await writeFile(environmentPath, "NEXT_PUBLIC_API_BASE_URL=/api/v1\n");

  assert.equal(findRootEnvironmentPath(repositoryRoot), environmentPath);
});

test("returns undefined when neither checkout owns an environment file", async (context) => {
  const repositoryRoot = await mkdtemp(join(tmpdir(), "taskedin-root-env-"));
  context.after(() => rm(repositoryRoot, { recursive: true, force: true }));

  assert.equal(findRootEnvironmentPath(repositoryRoot), undefined);
});
