import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const here = new URL("./", import.meta.url);
const apiRequire = createRequire(new URL("../../apps/backend-api/package.json", here));
const entry = apiRequire.resolve("sharp");
const installedRoot = dirname(dirname(entry));
const installed = JSON.parse(readFileSync(join(installedRoot, "package.json"), "utf8"));
const sharpRequire = createRequire(entry);
const semver = sharpRequire("semver");
const nativeBuild = readFileSync(new URL("build-native.sh", here), "utf8");
const dockerfile = readFileSync(new URL("Dockerfile", here), "utf8");
const probe = readFileSync(new URL("runtime-probe.mjs", here), "utf8");

test("native preflight resolves the installed export-only Sharp without compiling", () => {
  assert.equal(installed.name, "sharp");
  assert.throws(() => apiRequire.resolve("sharp/package.json"), {
    code: "ERR_PACKAGE_PATH_NOT_EXPORTED"
  });
  const result = spawnSync(
    process.execPath,
    [fileURLToPath(new URL("build-sharp-from-source.mjs", here)), "--check"],
    {
      encoding: "utf8",
      timeout: 10_000
    }
  );
  assert.equal(result.status, 0, result.stderr);
  const contract = JSON.parse(result.stdout);
  assert.equal(contract.root, installedRoot);
  assert.equal(contract.version, installed.version);
  assert.equal(contract.libvipsRange, installed.config.libvips);
  assert.equal(
    contract.sourceAddon,
    join(installedRoot, "src", "build", "Release", `sharp-linux-x64-${installed.version}.node`)
  );
});

test("pinned global libvips satisfies the actual Sharp package and runtime probe", () => {
  const pinned = nativeBuild.match(/LIBVIPS_VERSION="([0-9.]+)"/)?.[1];
  assert.ok(
    semver.satisfies(pinned, installed.config.libvips),
    `${pinned} does not satisfy Sharp ${installed.version}: ${installed.config.libvips}`
  );
  assert.equal(dockerfile.match(/ARG LIBVIPS_VERSION=([0-9.]+)/)?.[1], pinned);
  assert.equal(probe.match(/sharp\.versions\.vips, "([0-9.]+)"/)?.[1], pinned);
});

test("a separate Sharp copy fails preflight even with matching package versions", async (t) => {
  const { resolveSharedSharpContract } = await import("./sharp-source-contract.mjs");
  const fixture = mkdtempSync(join(tmpdir(), "taskedin-sharp-"));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  const fakeEntry = join(fixture, "entry.cjs");
  writeFileSync(fakeEntry, "");
  mkdirSync(join(fixture, "install"));
  writeFileSync(join(fixture, "install", "build.js"), "");
  writeFileSync(
    join(fixture, "package.json"),
    JSON.stringify({
      name: "sharp",
      version: installed.version,
      main: "entry.cjs",
      config: installed.config
    })
  );
  assert.throws(
    () => resolveSharedSharpContract({ resolve: () => fakeEntry }),
    /same Sharp source addon/
  );
});

test("source addon naming follows the installed gyp target and runtime loader", () => {
  const gyp = readFileSync(join(installedRoot, "src", "binding.gyp"), "utf8");
  const loader = readFileSync(join(installedRoot, "dist", "sharp.cjs"), "utf8");
  assert.ok(gyp.includes("'target_name': 'sharp-<(platform_and_arch)-<(sharp_version)'"));
  assert.ok(loader.includes("../src/build/Release/sharp-${runtimePlatform}-${version}.node"));
});

test("native build keeps the baseline CPU target and required codec flags", () => {
  assert.match(nativeBuild, /-O2 -march=x86-64 -mtune=generic/);
  assert.doesNotMatch(nativeBuild, /-march=(?:native|x86-64-v[234])/);
  for (const flag of [
    "highway=disabled",
    "orc=disabled",
    "jpeg=enabled",
    "png=enabled",
    "webp=enabled",
    "tiff=enabled",
    "heif=enabled",
    "rsvg=enabled"
  ]) {
    assert.ok(nativeBuild.includes(`-D${flag}`), flag);
  }
});

test("package discovery refuses a mismatched nearest manifest and an unbounded ancestor search", async (t) => {
  const { resolveSharpSourceContract } = await import("./sharp-source-contract.mjs");
  mkdirSync(resolve("tmp"), { recursive: true });
  const fixture = mkdtempSync(join(resolve("tmp"), "sharp-contract-"));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  const nested = join(fixture, "one", "two", "three", "four", "five", "six");
  mkdirSync(nested, { recursive: true });
  const fixtureEntry = join(nested, "entry.cjs");
  writeFileSync(fixtureEntry, "");
  writeFileSync(join(nested, "package.json"), JSON.stringify({ name: "another-package" }));
  const requireFrom = {
    resolve: (name) => {
      assert.equal(name, "sharp");
      return fixtureEntry;
    }
  };
  assert.throws(() => resolveSharpSourceContract(requireFrom), /nearest package.*sharp/i);
  rmSync(join(nested, "package.json"));
  writeFileSync(join(fixture, "package.json"), JSON.stringify({ name: "sharp" }));
  assert.throws(() => resolveSharpSourceContract(requireFrom), /four|4|bounded/i);
});

test("package discovery bounds manifest size and rejects unsafe addon versions", async (t) => {
  const { resolveSharpSourceContract } = await import("./sharp-source-contract.mjs");
  mkdirSync(resolve("tmp"), { recursive: true });
  const fixture = mkdtempSync(join(resolve("tmp"), "sharp-contract-"));
  t.after(() => rmSync(fixture, { recursive: true, force: true }));
  const fixtureEntry = join(fixture, "entry.cjs");
  writeFileSync(fixtureEntry, "");
  const requireFrom = { resolve: () => fixtureEntry };
  writeFileSync(join(fixture, "package.json"), " ".repeat(65_537));
  assert.throws(() => resolveSharpSourceContract(requireFrom), /manifest.*large/i);
  writeFileSync(
    join(fixture, "package.json"),
    JSON.stringify({
      name: "sharp",
      version: "../escape",
      main: "entry.cjs",
      config: { libvips: installed.config.libvips }
    })
  );
  assert.throws(() => resolveSharpSourceContract(requireFrom), /version/i);
});

test("loaded addon identity accepts only the exact versioned source output", async () => {
  const { resolveSharpSourceContract, sourceAddonFromCache } =
    await import("./sharp-source-contract.mjs");
  const contract = resolveSharpSourceContract(apiRequire);
  assert.equal(sourceAddonFromCache([contract.sourceAddon], contract), contract.sourceAddon);
  for (const wrong of [
    join(installedRoot, "src", "build", "Release", "sharp-linux-x64.node"),
    join(installedRoot, "node_modules", "@img", "sharp-linux-x64", "sharp.node"),
    join(
      installedRoot,
      "another-copy",
      "src",
      "build",
      "Release",
      `sharp-linux-x64-${installed.version}.node`
    )
  ]) {
    assert.throws(() => sourceAddonFromCache([wrong], contract), /source addon/);
  }
});
