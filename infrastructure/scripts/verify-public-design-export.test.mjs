import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import test from "node:test";
import { deflateSync } from "node:zlib";

import { verifyPublicDesignExport } from "./verify-public-design-export.mjs";

const screens = [
  ["116:2", "home-en-light-desktop"],
  ["349:323", "about-en-light-desktop"],
  ["349:812", "features-index-en-light-desktop"],
  ["506:10091", "features-continuation-en-light-desktop"],
  ["349:1536", "pricing-en-light-desktop"],
  ["592:1149", "blogs-en-light-desktop"],
  ["349:1822", "onboarding-en-light-desktop"],
  ["349:1964", "faqs-en-light-desktop"],
  ["349:2107", "contact-en-light-desktop"],
  ["349:2249", "privacy-en-light-desktop"],
  ["349:2394", "feature-detail-en-light-desktop"],
  ["349:2536", "blog-post-en-light-desktop"]
];

const requiredFiles = [
  "README.md",
  "tokens/colors.json",
  "tokens/typography.json",
  "tokens/spacing.json",
  "tokens/responsive.json",
  "tokens/theme-defaults.json",
  "motion/home-motion.json",
  "motion/interaction-inventory.md",
  "handoff/screen-inventory.md",
  "handoff/home-section-map.md",
  "handoff/asset-usage.md",
  "handoff/missing-variants.md"
];

function png(width = 1, height = 1, interlace = 0) {
  assert.equal(width, 1, "fixture currently supports a 1×1 PNG only");
  assert.equal(height, 1, "fixture currently supports a 1×1 PNG only");
  const crc32 = (bytes) => {
    let crc = 0xffffffff;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit += 1) {
        crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
      }
    }
    return (crc ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const bytes = Buffer.alloc(12 + data.length);
    bytes.writeUInt32BE(data.length, 0);
    bytes.write(type, 4, "ascii");
    data.copy(bytes, 8);
    bytes.writeUInt32BE(crc32(bytes.subarray(4, 8 + data.length)), 8 + data.length);
    return bytes;
  };
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 6, 0, 0, interlace], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.from([0, 0, 0, 0, 0]))),
    chunk("IEND", Buffer.alloc(0))
  ]);
}

async function write(root, file, contents) {
  const path = join(root, file);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, contents);
}

function entry({ nodeId, figmaName, file, category, bytes, sourceImageHash = null, ...extra }) {
  return {
    nodeId,
    figmaName,
    file,
    category,
    format: "png",
    width: 1,
    height: 1,
    byteSize: bytes.length,
    checksumSha256: createHash("sha256").update(bytes).digest("hex"),
    sourceImageHash,
    usages: ["home"],
    runtimeStatus: "reference-only",
    altTextRequired: false,
    approvalNote: "Approved design reference",
    ...extra
  };
}

async function makeFixture({ invalid = false } = {}) {
  const root = await mkdtemp(join(tmpdir(), "taskedin-public-design-"));
  const image = png();
  for (const directory of [
    "screens",
    "sections",
    "components",
    "assets/source-images",
    "assets/logos",
    "assets/icons",
    "assets/backgrounds",
    "assets/product-mockups",
    "assets/store-badges"
  ]) {
    await mkdir(join(root, directory), { recursive: true });
  }
  for (const file of requiredFiles) {
    await write(root, file, file.endsWith(".json") ? "{}\n" : "handoff evidence\n");
  }

  const entries = [];
  for (const [nodeId, figmaName] of screens) {
    const file = `screens/${figmaName}.png`;
    await write(root, file, image);
    entries.push(entry({ nodeId, figmaName, file, category: "screen", bytes: image }));
  }
  await write(root, "components/navigation/menu-open.png", image);
  entries.push(
    entry({
      nodeId: "900:1",
      figmaName: "navigation-menu-open",
      file: "components/navigation/menu-open.png",
      category: "component",
      bytes: image,
      runtimeStatus: invalid ? "code-ready" : "reference-only",
      componentStates: [{ name: "open", nodeId: "900:1", variantProperties: { state: "open" } }],
      motionReferences: ["motion/home-motion.json", "motion/interaction-inventory.md"]
    })
  );
  const vector = Buffer.from('<svg width="1" height="1" viewBox="0 0 1 1"></svg>');
  await write(root, "assets/icons/arrow.svg", vector);
  entries.push({
    ...entry({
      nodeId: "901:0",
      figmaName: "arrow-icon",
      file: "assets/icons/arrow.svg",
      category: "asset",
      bytes: vector
    }),
    format: "svg"
  });
  await write(root, "assets/source-images/team.png", image);
  entries.push(
    entry({
      nodeId: "901:1",
      figmaName: "team-photo",
      file: "assets/source-images/team.png",
      category: "asset",
      bytes: image,
      sourceImageHash: "source-image-team-sha",
      altTextRequired: true,
      altText: { en: "Team collaborating", ar: "فريق يتعاون" }
    })
  );
  if (invalid) {
    await write(root, "assets/logos/duplicate.png", image);
    entries.push(
      entry({
        nodeId: "902:1",
        figmaName: "duplicate-logo",
        file: "assets/logos/duplicate.png",
        category: "asset",
        bytes: image,
        sourceImageHash: "source-image-team-sha",
        runtimeStatus: "code-ready"
      })
    );
    await write(root, "assets/icons/undeclared.png", image);
  }
  await write(
    root,
    "manifest.json",
    JSON.stringify(
      {
        schemaVersion: 1,
        figma: { fileKey: "JoajNmP3IDzNn97jzMk5OT", publicCanvasNodeId: "1:821" },
        entries,
        missingVariants: ["arabic", "compact", "medium", "extra-large"]
      },
      null,
      2
    )
  );
  return root;
}

async function updateManifest(root, update) {
  const manifestPath = join(root, "manifest.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  update(manifest);
  await writeFile(manifestPath, JSON.stringify(manifest, null, 2));
}

async function addExportEntry(root, { file, bytes, format, width = 1, height = 1 }) {
  await write(root, file, bytes);
  await updateManifest(root, (manifest) => {
    manifest.entries.push({
      ...entry({
        nodeId: `test:${manifest.entries.length}`,
        figmaName: file
          .split("/")
          .at(-1)
          .replace(/\.[^.]+$/, ""),
        file,
        category: "asset",
        bytes
      }),
      format,
      width,
      height
    });
  });
}

test("accepts the 12 approved public screens and required handoff files", async (t) => {
  const validFixtureRoot = await makeFixture();
  t.after(() => rm(validFixtureRoot, { recursive: true, force: true }));

  const result = await verifyPublicDesignExport(validFixtureRoot);

  assert.equal(result.screenCount, 12);
  assert.equal(result.errors.length, 0, result.errors.join("\n"));
});

test("accepts SVG manifest metadata across LF and CRLF checkouts", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const canonicalSvg = Buffer.from('<svg width="1" height="1" viewBox="0 0 1 1">\n</svg>\n');
  const checkoutSvg = Buffer.from(canonicalSvg.toString("utf8").replace(/\n/g, "\r\n"));
  await write(root, "assets/icons/arrow.svg", checkoutSvg);
  await updateManifest(root, (manifest) => {
    const asset = manifest.entries.find((entry) => entry.file === "assets/icons/arrow.svg");
    asset.byteSize = canonicalSvg.length;
    asset.checksumSha256 = createHash("sha256").update(canonicalSvg).digest("hex");
  });

  const result = await verifyPublicDesignExport(root);

  assert.equal(result.errors.length, 0, result.errors.join("\n"));
});

test("accepts a selected local seed asset with a stable runtime role", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  await updateManifest(root, (manifest) => {
    const asset = manifest.entries.find((entry) => entry.file === "assets/source-images/team.png");
    asset.runtimeStatus = "selected-local-seed";
    asset.runtimeRole = "home-team-image";
  });

  const result = await verifyPublicDesignExport(root);

  assert.equal(result.errors.length, 0, result.errors.join("\n"));
});

test("accepts unique runtime aliases for one checksum-backed selected asset", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  await updateManifest(root, (manifest) => {
    const asset = manifest.entries.find((entry) => entry.file === "assets/source-images/team.png");
    asset.runtimeStatus = "selected-local-seed";
    asset.runtimeRole = "home-team-image";
    asset.runtimeAliases = ["about-team-image"];
  });

  const result = await verifyPublicDesignExport(root);

  assert.equal(result.errors.length, 0, result.errors.join("\n"));
});

test("rejects duplicate runtime aliases", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  await updateManifest(root, (manifest) => {
    const asset = manifest.entries.find((entry) => entry.file === "assets/source-images/team.png");
    asset.runtimeStatus = "selected-local-seed";
    asset.runtimeRole = "home-team-image";
    asset.runtimeAliases = ["home-team-image"];
  });

  const result = await verifyPublicDesignExport(root);

  assert.match(result.errors.join("\n"), /runtimeAliases must contain unique/);
});

test("rejects a selected local seed asset without a runtime role", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  await updateManifest(root, (manifest) => {
    const asset = manifest.entries.find((entry) => entry.file === "assets/source-images/team.png");
    asset.runtimeStatus = "selected-local-seed";
  });

  const result = await verifyPublicDesignExport(root);

  assert.match(result.errors.join("\n"), /runtimeRole is required/);
});

test("rejects duplicate checksums and undeclared exported files", async (t) => {
  const invalidFixtureRoot = await makeFixture({ invalid: true });
  t.after(() => rm(invalidFixtureRoot, { recursive: true, force: true }));

  const result = await verifyPublicDesignExport(invalidFixtureRoot);

  const errors = result.errors.join("\n");
  assert.match(errors, /duplicate checksum/);
  assert.match(errors, /not declared in manifest/);
});

test("rejects a declared byte-size mismatch", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  await updateManifest(root, (manifest) => {
    manifest.entries[0].byteSize += 1;
  });

  const result = await verifyPublicDesignExport(root);

  assert.match(result.errors.join("\n"), /byteSize does not match/);
});

test("rejects truncated PNG bytes even when declared metadata matches", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const truncated = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  await write(root, "screens/home-en-light-desktop.png", truncated);
  await updateManifest(root, (manifest) => {
    manifest.entries[0].byteSize = truncated.length;
    manifest.entries[0].checksumSha256 = createHash("sha256").update(truncated).digest("hex");
  });

  const result = await verifyPublicDesignExport(root);

  assert.match(result.errors.join("\n"), /not a valid PNG/);
});

test("accepts validated SVG exports with matching dimensions", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));

  const result = await verifyPublicDesignExport(root);

  assert.equal(result.errors.length, 0);
});

test("rejects motion evidence outside approved handoff paths", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  await updateManifest(root, (manifest) => {
    manifest.entries.find((entry) => entry.category === "component").motionReferences = [
      "README.md"
    ];
  });

  const result = await verifyPublicDesignExport(root);

  assert.match(result.errors.join("\n"), /invalid reference/);
});

test("rejects malformed component-state metadata", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  await updateManifest(root, (manifest) => {
    manifest.entries.find((entry) => entry.category === "component").componentStates = [
      { name: "open" }
    ];
  });

  const result = await verifyPublicDesignExport(root);

  assert.match(result.errors.join("\n"), /componentStates contains invalid metadata/);
});

test("rejects a CRC-valid PNG that has no IDAT image-data chunk", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const validPng = png();
  const noImageData = Buffer.concat([validPng.subarray(0, 33), validPng.subarray(-12)]);
  await write(root, "screens/home-en-light-desktop.png", noImageData);
  await updateManifest(root, (manifest) => {
    manifest.entries[0].byteSize = noImageData.length;
    manifest.entries[0].checksumSha256 = createHash("sha256").update(noImageData).digest("hex");
  });

  const result = await verifyPublicDesignExport(root);

  assert.match(result.errors.join("\n"), /not a valid PNG/);
});

test("rejects structurally incomplete SVG content", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const malformedSvg = Buffer.from('<svg width="1" height="1">');
  await write(root, "assets/icons/arrow.svg", malformedSvg);
  await updateManifest(root, (manifest) => {
    const vector = manifest.entries.find((entry) => entry.file === "assets/icons/arrow.svg");
    vector.byteSize = malformedSvg.length;
    vector.checksumSha256 = createHash("sha256").update(malformedSvg).digest("hex");
  });

  const result = await verifyPublicDesignExport(root);

  assert.match(result.errors.join("\n"), /not a valid SVG/);
});

test("rejects JPEG bytes with a frame header but no scan data", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const noScanJpeg = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 8, 8, 0, 1, 0, 1, 1, 1, 0xff, 0xd9]);
  await addExportEntry(root, {
    file: "assets/source-images/no-scan.jpg",
    bytes: noScanJpeg,
    format: "jpg"
  });

  const result = await verifyPublicDesignExport(root);

  assert.match(result.errors.join("\n"), /not a valid JPG/);
});

test("rejects WebP bytes with only an extended header and no image chunk", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const headerOnlyWebp = Buffer.alloc(30);
  headerOnlyWebp.write("RIFF", 0, "ascii");
  headerOnlyWebp.writeUInt32LE(22, 4);
  headerOnlyWebp.write("WEBPVP8X", 8, "ascii");
  headerOnlyWebp.writeUInt32LE(10, 16);
  await addExportEntry(root, {
    file: "assets/source-images/header-only.webp",
    bytes: headerOnlyWebp,
    format: "webp"
  });

  const result = await verifyPublicDesignExport(root);

  assert.match(result.errors.join("\n"), /not a valid WEBP/);
});

test("accepts a valid Adam7-interlaced PNG export", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const interlacedPng = png(1, 1, 1);
  await write(root, "screens/home-en-light-desktop.png", interlacedPng);
  await updateManifest(root, (manifest) => {
    manifest.entries[0].byteSize = interlacedPng.length;
    manifest.entries[0].checksumSha256 = createHash("sha256").update(interlacedPng).digest("hex");
  });

  const result = await verifyPublicDesignExport(root);

  assert.equal(result.errors.length, 0, result.errors.join("\n"));
});

test("rejects PNGs with an unsupported interlace method", async (t) => {
  const root = await makeFixture();
  t.after(() => rm(root, { recursive: true, force: true }));
  const invalidInterlacePng = png(1, 1, 2);
  await write(root, "screens/home-en-light-desktop.png", invalidInterlacePng);
  await updateManifest(root, (manifest) => {
    manifest.entries[0].byteSize = invalidInterlacePng.length;
    manifest.entries[0].checksumSha256 = createHash("sha256")
      .update(invalidInterlacePng)
      .digest("hex");
  });

  const result = await verifyPublicDesignExport(root);

  assert.match(result.errors.join("\n"), /not a valid PNG/);
});
