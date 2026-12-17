import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolveSharpSourceContract } from "./sharp-source-contract.mjs";

const apiRequire = createRequire(new URL("../../apps/backend-api/package.json", import.meta.url));
const sharpRequire = createRequire(resolveSharpSourceContract(apiRequire).manifestPath);
const nativeToolsRoot = "/opt/taskedin-native-tools/node_modules/";

function packageVersion(requireFrom, packageName) {
  const packagePath = requireFrom.resolve(`${packageName}/package.json`);
  assert.ok(
    packagePath.startsWith(nativeToolsRoot),
    `${packageName} did not resolve from pinned tools`
  );
  return JSON.parse(readFileSync(packagePath, "utf8")).version;
}

assert.equal(packageVersion(sharpRequire, "node-addon-api"), "8.5.0");
assert.equal(
  packageVersion(createRequire("/opt/taskedin-native-tools/resolve.cjs"), "node-gyp"),
  "11.5.0"
);
assert.equal(execFileSync("node-gyp", ["--version"], { encoding: "utf8" }).trim(), "v11.5.0");
