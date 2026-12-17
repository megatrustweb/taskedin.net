import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

test("HEIF runtime accepts only the pinned source library actually loaded by the process", async () => {
  const { assertLoadedHeif } = await import("./heif-runtime-contract.mjs");
  const mapping = (path) => `7f010000-7f020000 r-xp 00000000 00:01 42 ${path}`;
  const expected = "/usr/local/lib/libheif.so.1.23.6";
  assert.doesNotThrow(() => assertLoadedHeif([mapping(expected), mapping(expected)].join("\n")));
  for (const paths of [
    [],
    ["/usr/lib/x86_64-linux-gnu/libheif.so.1.15.1"],
    ["/usr/local/lib/libheif.so.1.23.5"],
    [expected, "/usr/lib/x86_64-linux-gnu/libheif.so.1.15.1"]
  ]) {
    assert.throws(() => assertLoadedHeif(paths.map(mapping).join("\n")), /libheif/);
  }
});

test("native packaging pins compatible HEIF before libvips without overriding Sharp defaults", () => {
  const source = readFileSync(new URL("build-native.sh", import.meta.url), "utf8");
  const dockerfile = readFileSync(new URL("Dockerfile", import.meta.url), "utf8");
  const probe = readFileSync(new URL("runtime-probe.mjs", import.meta.url), "utf8");
  assert.match(source, /LIBHEIF_VERSION="1\.23\.6"/);
  assert.match(source, /4484346dc5995319dbc11e3a1c35d0a2ec46511ce370900869337fd2c7033125/);
  assert.ok(source.indexOf("cmake --install") < source.indexOf("meson setup"));
  for (const codec of ["LIBDE265", "X265", "AOM_DECODER", "AOM_ENCODER"]) {
    assert.ok(source.includes(`-DWITH_${codec}=ON`), codec);
  }
  assert.match(source, /-DENABLE_PLUGIN_LOADING=OFF/);
  assert.match(source, /-DCMAKE_INSTALL_LIBDIR=lib/);
  assert.match(probe, /assertLoadedHeif\(readFileSync\("\/proc\/self\/maps", "utf8"\)\)/);
  assert.match(probe, /\["jpeg", "png", "webp", "avif", "tiff"\]/);
  assert.doesNotMatch(probe, /tune\s*:/);
  const runtime = dockerfile.split("AS runtime-base")[1];
  assert.doesNotMatch(runtime, /\blibheif1\b/);
  for (const dependency of ["libaom3", "libde265-0", "libx265-199"]) {
    assert.ok(runtime.includes(dependency), dependency);
  }
  assert.ok(
    dockerfile.indexOf("node infrastructure/self-hosted/runtime-probe.mjs") <
      dockerfile.indexOf("pnpm --filter @taskedin/public-website build")
  );
});
