import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const hookContents = [
  "#!/bin/sh",
  'exec node infrastructure/scripts/commit-message-policy.mjs --file "$1"',
  ""
].join("\n");

export function installCommitMessageHook({ repositoryRoot }) {
  const runGit = (...args) =>
    execFileSync("git", args, {
      cwd: repositoryRoot,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"]
    }).trim();
  const commonDirectory = runGit("rev-parse", "--path-format=absolute", "--git-common-dir");
  const hooksDirectory = join(commonDirectory, "hooks");
  const configured = spawnSync("git", ["config", "--get", "core.hooksPath"], {
    cwd: repositoryRoot,
    encoding: "utf8"
  });
  if (configured.status !== 0 && configured.status !== 1)
    throw new Error("Unable to inspect core.hooksPath.");
  if (
    configured.status === 0 &&
    resolve(repositoryRoot, configured.stdout.trim()) !== resolve(hooksDirectory)
  ) {
    throw new Error(
      "Existing core.hooksPath configuration is preserved; install the commit-msg check manually in that hook."
    );
  }
  if (!existsSync(join(repositoryRoot, "infrastructure/scripts/commit-message-policy.mjs"))) {
    throw new Error("Repository commit message policy is missing.");
  }
  const hookPath = join(hooksDirectory, "commit-msg");
  if (existsSync(hookPath) && readFileSync(hookPath, "utf8") !== hookContents) {
    throw new Error(
      "Existing commit-msg hook is preserved; add the policy check to that hook manually."
    );
  }
  mkdirSync(hooksDirectory, { recursive: true });
  if (!existsSync(hookPath)) writeFileSync(hookPath, hookContents, { flag: "wx", mode: 0o755 });
  chmodSync(hookPath, 0o755);
  return hookPath;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 2 || args[0] !== "--root")) {
      throw new Error("Usage: install-commit-message-hook.mjs [--root <repository>]");
    }
    const repositoryRoot = resolve(
      args[1] ?? resolve(dirname(fileURLToPath(import.meta.url)), "../..")
    );
    const hook = installCommitMessageHook({ repositoryRoot });
    console.log(`Installed repository-local commit-msg hook: ${hook}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : "Commit hook installation failed.");
    process.exitCode = 1;
  }
}
