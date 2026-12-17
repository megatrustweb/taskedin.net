import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, resolve } from "node:path";

export function findRootEnvironmentPath(repositoryRoot) {
  const localEnvironmentPath = resolve(repositoryRoot, ".env");
  if (existsSync(localEnvironmentPath)) return localEnvironmentPath;

  let gitFile;
  try {
    gitFile = readFileSync(resolve(repositoryRoot, ".git"), "utf8");
  } catch {
    return undefined;
  }

  const gitDirectoryMatch = /^gitdir:\s*(.+)$/im.exec(gitFile);
  if (!gitDirectoryMatch) return undefined;

  const worktreeGitDirectory = resolve(repositoryRoot, gitDirectoryMatch[1].trim());
  const worktreesDirectory = dirname(worktreeGitDirectory);
  if (basename(worktreesDirectory) !== "worktrees") return undefined;

  const mainRepositoryRoot = dirname(dirname(worktreesDirectory));
  const mainEnvironmentPath = resolve(mainRepositoryRoot, ".env");
  return existsSync(mainEnvironmentPath) ? mainEnvironmentPath : undefined;
}
