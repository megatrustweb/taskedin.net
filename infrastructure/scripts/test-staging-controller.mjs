import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

export function controllerTestCommand(platform, root) {
  const args = [
    "-B",
    "-m",
    "unittest",
    "discover",
    "-s",
    "infrastructure/self-hosted/cd/tests",
    "-v"
  ];
  if (platform !== "win32") return { binary: "python3", args };
  const match = /^([A-Za-z]):[\\/](.*)$/u.exec(root);
  if (!match) throw new Error("A local drive checkout is required for WSL tests");
  const directory = `/mnt/${match[1].toLowerCase()}/${match[2].replaceAll("\\", "/")}`;
  return { binary: "wsl.exe", args: ["-d", "Ubuntu", "--cd", directory, "--", "python3", ...args] };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { binary, args } = controllerTestCommand(process.platform, process.cwd());
  const result = spawnSync(binary, args, { stdio: "inherit" });
  if (result.error) console.error("The Linux Python test environment could not be started.");
  process.exitCode = result.status ?? 1;
}
