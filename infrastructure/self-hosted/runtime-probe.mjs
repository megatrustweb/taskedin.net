import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { resolveSharedSharpContract, sourceAddonFromCache } from "./sharp-source-contract.mjs";
import { probeNextImages } from "./next-image-probe.mjs";
import { assertLoadedHeif } from "./heif-runtime-contract.mjs";

const apiRequire = createRequire(new URL("../../apps/backend-api/package.json", import.meta.url));
const databaseRequire = createRequire(
  new URL("../../packages/database/package.json", import.meta.url)
);

async function probeNativeModules() {
  const contract = resolveSharedSharpContract(apiRequire);
  const sharp = apiRequire("sharp");
  const argon2 = apiRequire("argon2");
  const loadedAddon = sourceAddonFromCache(Object.keys(apiRequire.cache), contract);
  const linkedLibraries = execFileSync("ldd", [loadedAddon], { encoding: "utf8" });
  assert.match(
    linkedLibraries,
    /libvips\.so\.42 => \/usr\/local\/lib\/(?:x86_64-linux-gnu\/)?libvips\.so\.42\s/
  );
  assert.equal(sharp.versions.vips, "8.18.8");

  for (const format of ["jpeg", "png", "webp", "avif", "tiff"]) {
    const input = await sharp({
      create: { width: 24, height: 16, channels: 3, background: "#345678" }
    })
      .toFormat(format)
      .toBuffer();
    const output = await sharp(input)
      .rotate(90)
      .extract({ left: 0, top: 0, width: 12, height: 12 })
      .resize(6, 6)
      .webp()
      .toBuffer();
    const metadata = await sharp(output).metadata();
    assert.deepEqual([metadata.width, metadata.height, metadata.format], [6, 6, "webp"]);
  }
  assertLoadedHeif(readFileSync("/proc/self/maps", "utf8"));

  const gif = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");
  const gifMetadata = await sharp(gif).metadata();
  assert.deepEqual([gifMetadata.width, gifMetadata.height, gifMetadata.format], [1, 1, "gif"]);
  const gifPng = await sharp(gif).png().toBuffer();
  assert.equal((await sharp(gifPng).metadata()).format, "png");

  const svg = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="2" height="3"><rect width="2" height="3" fill="#345678"/></svg>'
  );
  const svgMetadata = await sharp(svg).metadata();
  assert.deepEqual([svgMetadata.width, svgMetadata.height, svgMetadata.format], [2, 3, "svg"]);
  const svgPng = await sharp(svg).png().toBuffer();
  const svgPngMetadata = await sharp(svgPng).metadata();
  assert.deepEqual(
    [svgPngMetadata.width, svgPngMetadata.height, svgPngMetadata.format],
    [2, 3, "png"]
  );

  await probeNextImages(sharp);
  const fixture = "native-probe-fixture";
  assert.equal(await argon2.verify(await argon2.hash(fixture), fixture), true);
}

async function probePrismaEngine() {
  const { PrismaClient } = databaseRequire("@taskedin/database/client");
  const client = new PrismaClient();
  await client.$disconnect();

  const generatedDirectory = dirname(databaseRequire.resolve("@taskedin/database/client"));
  const engineName = readdirSync(generatedDirectory).find((name) =>
    /^libquery_engine-.*\.so\.node$/.test(name)
  );
  assert.ok(engineName, "generated Prisma library engine is missing");
  assert.equal(typeof databaseRequire(join(generatedDirectory, engineName)), "object");
}

try {
  await probeNativeModules();
  await probePrismaEngine();
  console.log("Native runtime probe passed.");
} catch (error) {
  console.error(
    "Native runtime probe failed:",
    error instanceof Error ? error.message : "unknown error"
  );
  process.exitCode = 1;
}
