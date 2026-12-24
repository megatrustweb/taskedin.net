import assert from "node:assert/strict";
import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";

export function resolveSharpSourceContract(requireFrom) {
  const entry = realpathSync(requireFrom.resolve("sharp"));
  let root = dirname(entry);
  for (let depth = 0; depth < 4; depth += 1) {
    const manifestPath = join(root, "package.json");
    if (existsSync(manifestPath)) {
      assert.ok(statSync(manifestPath).size <= 65_536, "Sharp package manifest is too large");
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      assert.equal(manifest.name, "sharp", "The nearest package manifest must identify sharp");
      assert.match(manifest.version, /^\d+\.\d+\.\d+$/, "Unsupported Sharp package version");
      assert.equal(typeof manifest.main, "string", "Sharp package main entry is missing");
      const mainPath = resolve(root, manifest.main);
      const mainRelative = relative(root, mainPath);
      assert.ok(
        !isAbsolute(mainRelative) && !mainRelative.startsWith(".."),
        "Sharp main entry escapes its package"
      );
      assert.equal(
        realpathSync(mainPath),
        entry,
        "Sharp manifest does not identify its resolved main entry"
      );
      assert.equal(
        typeof manifest.config?.libvips,
        "string",
        "Sharp libvips requirement is missing"
      );
      const buildScript = join(root, "install", "build.js");
      assert.ok(existsSync(buildScript), "Sharp source build entry is missing");
      const sourceBuildDirectory = join(root, "src", "build");
      return {
        root,
        manifestPath,
        version: manifest.version,
        libvipsRange: manifest.config.libvips,
        buildScript,
        sourceBuildDirectory,
        sourceAddon: join(
          sourceBuildDirectory,
          "Release",
          `sharp-linux-x64-${manifest.version}.node`
        )
      };
    }
    const parent = dirname(root);
    if (parent === root) break;
    root = parent;
  }
  throw new Error("Sharp package manifest was not found within the bounded four-directory search");
}

export function sourceAddonFromCache(paths, contract) {
  const loaded = paths.find((path) => path === contract.sourceAddon);
  assert.ok(loaded, "Sharp did not load its exact versioned source addon");
  return loaded;
}

export const nextApps = ["public-website", "admin-dashboard"].map((app) =>
  createRequire(new URL(`../../apps/${app}/package.json`, import.meta.url))
);

// Native builds compile one addon. A second Sharp installation, even at the
// same version, could silently select an x86-64-v2 binary on the staging host.
export function resolveSharedSharpContract(apiRequire) {
  const contract = resolveSharpSourceContract(apiRequire);
  for (const app of nextApps) {
    const optimizer = createRequire(app.resolve("next/dist/server/image-optimizer/sharp"));
    const nextContract = resolveSharpSourceContract(optimizer);
    assert.equal(
      nextContract.sourceAddon,
      contract.sourceAddon,
      "Next.js and the API must resolve the same Sharp source addon"
    );
  }
  return contract;
}
