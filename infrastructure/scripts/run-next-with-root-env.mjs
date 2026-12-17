import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { findRootEnvironmentPath } from "./root-environment-path.mjs";

const repositoryRoot = resolve(import.meta.dirname, "../..");
const environmentPath = findRootEnvironmentPath(repositoryRoot);

if (environmentPath) {
  const lines = readFileSync(environmentPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#") || !trimmed.includes("=")) continue;
    const [rawKey, ...rawValueParts] = trimmed.split("=");
    const key = rawKey.trim();
    if (key && key !== "NODE_ENV" && process.env[key] === undefined) {
      process.env[key] = rawValueParts.join("=");
    }
  }
}

const [command, ...argumentsList] = process.argv.slice(2);
if (!command) {
  console.error("Usage: node run-next-with-root-env.mjs <command> [...args]");
  process.exit(1);
}

const result = spawnSync(command, argumentsList, {
  env: process.env,
  shell: process.platform === "win32",
  stdio: "inherit"
});

process.exit(result.status ?? 1);
