import assert from "node:assert/strict";
import { existsSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { resolveSharpSourceContract } from "./sharp-source-contract.mjs";

const apiRequire = createRequire(new URL("../../apps/backend-api/package.json", import.meta.url));
const contract = resolveSharpSourceContract(apiRequire);
const args = process.argv.slice(2);
assert.ok(
  args.length === 0 || (args.length === 1 && args[0] === "--check"),
  "Usage: build-sharp-from-source.mjs [--check]"
);

if (args[0] === "--check") {
  console.log(JSON.stringify(contract));
} else {
  assert.equal(
    `${process.platform}-${process.arch}`,
    "linux-x64",
    "The native build requires Linux x64"
  );
  const sharpRequire = createRequire(contract.manifestPath);
  const libvips = sharpRequire(join(contract.root, "dist", "libvips.cjs"));
  assert.ok(
    sharpRequire("semver").satisfies(libvips.globalLibvipsVersion(), contract.libvipsRange),
    "Global libvips does not satisfy the installed Sharp requirement"
  );
  rmSync(contract.sourceBuildDirectory, { recursive: true, force: true });
  const result = spawnSync(process.execPath, [contract.buildScript], {
    cwd: contract.root,
    env: process.env,
    stdio: "inherit"
  });

  assert.equal(result.status, 0, result.error?.message ?? "Sharp source build failed");
  assert.ok(existsSync(contract.sourceAddon), "Sharp versioned source addon was not produced");
}
