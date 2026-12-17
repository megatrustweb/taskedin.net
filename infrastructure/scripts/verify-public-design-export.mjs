import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import { basename, extname, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { inflateSync } from "node:zlib";

const FIGMA_FILE_KEY = "JoajNmP3IDzNn97jzMk5OT";
const PUBLIC_CANVAS_NODE_ID = "1:821";
const REQUIRED_DIRECTORIES = [
  "screens",
  "sections",
  "components",
  "assets/source-images",
  "assets/logos",
  "assets/icons",
  "assets/backgrounds",
  "assets/product-mockups",
  "assets/store-badges"
];
const REQUIRED_FILES = [
  "README.md",
  "manifest.json",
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
const EXPECTED_SCREENS = [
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
const REQUIRED_MISSING_VARIANTS = ["arabic", "compact", "medium", "extra-large"];
const EXPORT_DIRECTORIES = ["screens", "sections", "components", "assets"];
const SUPPORTED_FORMATS = new Set(["png", "svg", "jpg", "jpeg", "webp"]);
const APPROVED_MOTION_REFERENCES = new Set([
  "motion/home-motion.json",
  "motion/interaction-inventory.md"
]);
const RUNTIME_STATUSES = new Set([
  "reference-only",
  "code-ready",
  "temporary-runtime-candidate",
  "selected-local-seed"
]);

function normalizedPath(file) {
  return file.replace(/\\/g, "/");
}

function canonicalManifestBytes(bytes, format) {
  return format === "svg"
    ? Buffer.from(bytes.toString("utf8").replace(/\r\n/g, "\n"), "utf8")
    : bytes;
}

function isInsideRoot(root, target) {
  const rel = relative(root, target);
  return rel === "" || (!rel.startsWith(`..${sep}`) && rel !== "..");
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function adam7DataLength(width, height, bitsPerPixel) {
  const passes = [
    [0, 0, 8, 8],
    [4, 0, 8, 8],
    [0, 4, 4, 8],
    [2, 0, 4, 4],
    [0, 2, 2, 4],
    [1, 0, 2, 2],
    [0, 1, 1, 2]
  ];
  return passes.reduce((total, [xStart, yStart, xStep, yStep]) => {
    const passWidth = width > xStart ? Math.ceil((width - xStart) / xStep) : 0;
    const passHeight = height > yStart ? Math.ceil((height - yStart) / yStep) : 0;
    return passWidth === 0 || passHeight === 0
      ? total
      : total + passHeight * (1 + Math.ceil((passWidth * bitsPerPixel) / 8));
  }, 0);
}

function pngDimensions(bytes) {
  if (bytes.length < 45 || bytes.toString("hex", 0, 8) !== "89504e470d0a1a0a") return null;
  let offset = 8;
  let dimensions = null;
  let imageData = [];
  let header = null;
  let foundIend = false;
  while (offset + 12 <= bytes.length) {
    const length = bytes.readUInt32BE(offset);
    const chunkEnd = offset + 12 + length;
    if (chunkEnd > bytes.length) return null;
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    const expectedCrc = bytes.readUInt32BE(offset + 8 + length);
    if (crc32(bytes.subarray(offset + 4, offset + 8 + length)) !== expectedCrc) return null;
    if (type === "IHDR") {
      if (offset !== 8 || length !== 13) return null;
      dimensions = {
        width: bytes.readUInt32BE(offset + 8),
        height: bytes.readUInt32BE(offset + 12)
      };
      header = {
        bitDepth: bytes[offset + 16],
        colorType: bytes[offset + 17],
        compression: bytes[offset + 18],
        filter: bytes[offset + 19],
        interlace: bytes[offset + 20]
      };
    }
    if (type === "IDAT") imageData.push(bytes.subarray(offset + 8, offset + 8 + length));
    if (type === "IEND") {
      if (length !== 0 || chunkEnd !== bytes.length) return null;
      foundIend = true;
      break;
    }
    offset = chunkEnd;
  }
  if (!dimensions?.width || !dimensions?.height || !header || !foundIend || imageData.length === 0)
    return null;
  const samplesByColorType = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
  const samples = samplesByColorType[header.colorType];
  const validBitDepths = {
    0: [1, 2, 4, 8, 16],
    2: [8, 16],
    3: [1, 2, 4, 8],
    4: [8, 16],
    6: [8, 16]
  };
  if (
    !samples ||
    !validBitDepths[header.colorType].includes(header.bitDepth) ||
    header.compression !== 0 ||
    header.filter !== 0 ||
    ![0, 1].includes(header.interlace)
  )
    return null;
  try {
    const bitsPerPixel = samples * header.bitDepth;
    const expectedLength =
      header.interlace === 0
        ? dimensions.height * (1 + Math.ceil((dimensions.width * bitsPerPixel) / 8))
        : adam7DataLength(dimensions.width, dimensions.height, bitsPerPixel);
    return inflateSync(Buffer.concat(imageData)).length === expectedLength ? dimensions : null;
  } catch {
    return null;
  }
}

function jpegDimensions(bytes) {
  if (
    bytes.length < 10 ||
    bytes[0] !== 0xff ||
    bytes[1] !== 0xd8 ||
    bytes.at(-2) !== 0xff ||
    bytes.at(-1) !== 0xd9
  )
    return null;
  let dimensions = null;
  for (let offset = 2; offset + 9 < bytes.length; ) {
    if (bytes[offset] !== 0xff) return null;
    while (bytes[offset] === 0xff) offset += 1;
    const marker = bytes[offset++];
    if (marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > bytes.length) return null;
    const length = bytes.readUInt16BE(offset);
    if (length < 2 || offset + length > bytes.length) return null;
    if (
      (marker >= 0xc0 && marker <= 0xc3) ||
      (marker >= 0xc5 && marker <= 0xc7) ||
      (marker >= 0xc9 && marker <= 0xcb) ||
      (marker >= 0xcd && marker <= 0xcf)
    ) {
      if (length < 8) return null;
      dimensions = {
        width: bytes.readUInt16BE(offset + 5),
        height: bytes.readUInt16BE(offset + 3)
      };
    }
    if (marker === 0xda)
      return dimensions && offset + length < bytes.length - 2 ? dimensions : null;
    offset += length;
  }
  return null;
}

function webpDimensions(bytes) {
  if (
    bytes.length < 20 ||
    bytes.toString("ascii", 0, 4) !== "RIFF" ||
    bytes.toString("ascii", 8, 12) !== "WEBP" ||
    bytes.readUInt32LE(4) + 8 !== bytes.length
  )
    return null;
  let offset = 12;
  let dimensions = null;
  let hasImageChunk = false;
  while (offset + 8 <= bytes.length) {
    const type = bytes.toString("ascii", offset, offset + 4);
    const length = bytes.readUInt32LE(offset + 4);
    const dataOffset = offset + 8;
    const next = dataOffset + length + (length % 2);
    if (next > bytes.length) return null;
    if (type === "VP8X" && length >= 10) {
      dimensions = {
        width: 1 + bytes.readUIntLE(dataOffset + 4, 3),
        height: 1 + bytes.readUIntLE(dataOffset + 7, 3)
      };
    }
    if (
      type === "VP8 " &&
      length >= 10 &&
      bytes[dataOffset + 3] === 0x9d &&
      bytes[dataOffset + 4] === 0x01 &&
      bytes[dataOffset + 5] === 0x2a
    ) {
      dimensions = {
        width: bytes.readUInt16LE(dataOffset + 6) & 0x3fff,
        height: bytes.readUInt16LE(dataOffset + 8) & 0x3fff
      };
      hasImageChunk = true;
    }
    if (type === "VP8L" && length >= 5 && bytes[dataOffset] === 0x2f) {
      const bits = bytes.readUInt32LE(dataOffset + 1);
      dimensions = { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
      hasImageChunk = true;
    }
    offset = next;
  }
  return offset === bytes.length && hasImageChunk && dimensions?.width > 0 && dimensions?.height > 0
    ? dimensions
    : null;
}

function svgDimensions(bytes) {
  const source = bytes.toString("utf8").trim();
  const openingTag =
    source.match(/^<?xml[^>]*>\s*<svg\b([^>]*)>/i) ?? source.match(/^<svg\b([^>]*)>/i);
  if (!openingTag || !/<\/svg>\s*$/i.test(source)) return null;
  const attributes = openingTag[1];
  const numericAttribute = (name) =>
    attributes.match(
      new RegExp(`\\b${name}\\s*=\\s*["']([0-9]+(?:\\.[0-9]+)?)(?:px)?["']`, "i")
    )?.[1];
  const width = numericAttribute("width");
  const height = numericAttribute("height");
  if (width && height) return { width: Number(width), height: Number(height) };
  const viewBox = attributes.match(
    /\bviewBox\s*=\s*["']\s*[-0-9.]+\s+[-0-9.]+\s+([0-9.]+)\s+([0-9.]+)\s*["']/i
  );
  return viewBox ? { width: Number(viewBox[1]), height: Number(viewBox[2]) } : null;
}

function imageDimensions(bytes, format) {
  if (format === "png") return pngDimensions(bytes);
  if (format === "jpg" || format === "jpeg") return jpegDimensions(bytes);
  if (format === "webp") return webpDimensions(bytes);
  if (format === "svg") return svgDimensions(bytes);
  return null;
}

async function filesBelow(root, directory) {
  const path = resolve(root, directory);
  const entries = await readdir(path, { withFileTypes: true });
  const files = [];
  for (const item of entries) {
    const child = resolve(path, item.name);
    if (item.isDirectory()) files.push(...(await filesBelow(root, relative(root, child))));
    if (item.isFile()) files.push(normalizedPath(relative(root, child)));
  }
  return files;
}

function hasLocalizedAltText(altText) {
  return Boolean(
    altText &&
    typeof altText.en === "string" &&
    altText.en.trim() &&
    typeof altText.ar === "string" &&
    altText.ar.trim()
  );
}

/**
 * Validate the reproducible Figma handoff package without serving its reference
 * exports at runtime. The result is intentionally data-shaped for node:test and CI.
 */
export async function verifyPublicDesignExport(root) {
  const exportRoot = resolve(root);
  const errors = [];
  for (const directory of REQUIRED_DIRECTORIES) {
    if (!existsSync(resolve(exportRoot, directory)))
      errors.push(`Missing required directory: ${directory}`);
  }
  for (const file of REQUIRED_FILES) {
    if (!existsSync(resolve(exportRoot, file)))
      errors.push(`Missing required handoff file: ${file}`);
  }

  const manifestPath = resolve(exportRoot, "manifest.json");
  if (!existsSync(manifestPath)) return { screenCount: 0, errors };

  let manifest;
  try {
    manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (error) {
    errors.push(`Invalid manifest.json: ${error.message}`);
    return { screenCount: 0, errors };
  }

  if (manifest.schemaVersion !== 1) errors.push("manifest.schemaVersion must be 1");
  if (manifest.figma?.fileKey !== FIGMA_FILE_KEY)
    errors.push("manifest.figma.fileKey is not approved");
  if (manifest.figma?.publicCanvasNodeId !== PUBLIC_CANVAS_NODE_ID)
    errors.push("manifest.figma.publicCanvasNodeId is not approved");
  if (!Array.isArray(manifest.entries)) {
    errors.push("manifest.entries must be an array");
    return { screenCount: 0, errors };
  }

  const declaredFiles = new Set();
  const sourceHashes = new Set();
  const codeReadyChecksums = new Set();
  let hasStateMetadata = false;
  let hasMotionEvidence = false;
  for (const [index, entry] of manifest.entries.entries()) {
    const label = `manifest.entries[${index}]`;
    if (!entry || typeof entry !== "object") {
      errors.push(`${label} must be an object`);
      continue;
    }
    if (typeof entry.file !== "string" || !entry.file) {
      errors.push(`${label}.file is required`);
      continue;
    }
    const file = normalizedPath(entry.file);
    const fullPath = resolve(exportRoot, file);
    if (!isInsideRoot(exportRoot, fullPath)) {
      errors.push(`${label}.file escapes the export root: ${entry.file}`);
      continue;
    }
    if (declaredFiles.has(file)) errors.push(`Duplicate manifest file declaration: ${file}`);
    declaredFiles.add(file);
    if (!existsSync(fullPath)) {
      errors.push(`${label}.file does not exist: ${file}`);
      continue;
    }
    const bytes = await readFile(fullPath);
    const manifestBytes = canonicalManifestBytes(bytes, entry.format);
    const extension = extname(file).slice(1).toLowerCase();
    if (!SUPPORTED_FORMATS.has(entry.format))
      errors.push(`${label}.format is not supported for exported media`);
    if (entry.format !== extension)
      errors.push(`${label}.format must match file extension for ${file}`);
    if (!Number.isInteger(entry.byteSize) || entry.byteSize < 0)
      errors.push(`${label}.byteSize must be a non-negative integer`);
    else if (entry.byteSize !== manifestBytes.length)
      errors.push(`${label}.byteSize does not match ${file}`);
    if (
      !Number.isInteger(entry.width) ||
      entry.width <= 0 ||
      !Number.isInteger(entry.height) ||
      entry.height <= 0
    ) {
      errors.push(`${label} must declare positive integer dimensions`);
    }
    const dimensions = imageDimensions(bytes, entry.format);
    if (!dimensions)
      errors.push(`${label}.file is not a valid ${String(entry.format).toUpperCase()}: ${file}`);
    if (dimensions && (dimensions.width !== entry.width || dimensions.height !== entry.height)) {
      errors.push(`${label} dimensions do not match ${file}`);
    }
    const checksum = createHash("sha256").update(manifestBytes).digest("hex");
    if (!/^[a-f0-9]{64}$/.test(entry.checksumSha256 ?? "") || entry.checksumSha256 !== checksum) {
      errors.push(`${label}.checksumSha256 does not match ${file}`);
    }
    if (!["screen", "section", "component", "asset"].includes(entry.category))
      errors.push(`${label}.category is invalid`);
    if (
      typeof entry.nodeId !== "string" ||
      !entry.nodeId ||
      typeof entry.figmaName !== "string" ||
      !entry.figmaName
    ) {
      errors.push(`${label} requires Figma node ID and name`);
    }
    if (!Array.isArray(entry.usages) || entry.usages.length === 0)
      errors.push(`${label}.usages is required`);
    if (!RUNTIME_STATUSES.has(entry.runtimeStatus)) {
      errors.push(`${label}.runtimeStatus is invalid`);
    }
    if (
      entry.runtimeStatus === "selected-local-seed" &&
      (typeof entry.runtimeRole !== "string" || !entry.runtimeRole.trim())
    ) {
      errors.push(`${label}.runtimeRole is required for a selected local seed`);
    }
    if (entry.runtimeAliases !== undefined) {
      const aliases = entry.runtimeAliases;
      if (
        entry.runtimeStatus !== "selected-local-seed" ||
        !Array.isArray(aliases) ||
        aliases.length === 0 ||
        aliases.some((alias) => typeof alias !== "string" || !alias.trim()) ||
        new Set([entry.runtimeRole, ...aliases]).size !== aliases.length + 1
      ) {
        errors.push(
          `${label}.runtimeAliases must contain unique non-empty aliases on a selected local seed`
        );
      }
    }
    if (typeof entry.altTextRequired !== "boolean")
      errors.push(`${label}.altTextRequired must be boolean`);
    if (entry.altTextRequired && !hasLocalizedAltText(entry.altText))
      errors.push(`${label} requires localized alt text`);
    if (typeof entry.approvalNote !== "string" || !entry.approvalNote.trim())
      errors.push(`${label}.approvalNote is required`);
    if (
      entry.sourceImageHash !== null &&
      (typeof entry.sourceImageHash !== "string" || !entry.sourceImageHash.trim())
    ) {
      errors.push(`${label}.sourceImageHash must be a non-empty string or null`);
    }
    if (typeof entry.sourceImageHash === "string") {
      if (sourceHashes.has(entry.sourceImageHash))
        errors.push(`Duplicate source image hash: ${entry.sourceImageHash}`);
      sourceHashes.add(entry.sourceImageHash);
    }
    if (entry.runtimeStatus === "code-ready") {
      if (codeReadyChecksums.has(entry.checksumSha256))
        errors.push(`duplicate checksum among code-ready exports: ${entry.checksumSha256}`);
      codeReadyChecksums.add(entry.checksumSha256);
    }
    if (entry.componentStates !== undefined) {
      const validComponentStates =
        Array.isArray(entry.componentStates) &&
        entry.componentStates.length > 0 &&
        entry.componentStates.every(
          (state) =>
            state &&
            typeof state === "object" &&
            typeof state.name === "string" &&
            state.name.trim() &&
            typeof state.nodeId === "string" &&
            state.nodeId.trim() &&
            state.variantProperties &&
            typeof state.variantProperties === "object" &&
            !Array.isArray(state.variantProperties)
        );
      if (!validComponentStates) errors.push(`${label}.componentStates contains invalid metadata`);
      else hasStateMetadata = true;
    }
    if (Array.isArray(entry.motionReferences) && entry.motionReferences.length > 0) {
      hasMotionEvidence = true;
      for (const motionReference of entry.motionReferences) {
        if (typeof motionReference !== "string") {
          errors.push(`${label}.motionReferences contains an invalid reference`);
          continue;
        }
        const normalizedReference = normalizedPath(motionReference);
        const target = resolve(exportRoot, normalizedReference);
        if (
          !APPROVED_MOTION_REFERENCES.has(normalizedReference) ||
          !isInsideRoot(exportRoot, target) ||
          !existsSync(target)
        )
          errors.push(`${label}.motionReferences contains an invalid reference`);
      }
    }
  }

  for (const directory of EXPORT_DIRECTORIES) {
    if (!existsSync(resolve(exportRoot, directory))) continue;
    for (const file of await filesBelow(exportRoot, directory)) {
      if (!declaredFiles.has(file)) errors.push(`Exported file not declared in manifest: ${file}`);
    }
  }
  if (!hasStateMetadata) errors.push("Manifest must include component state metadata");
  if (!hasMotionEvidence)
    errors.push("Manifest must include interaction or motion evidence references");

  const expectedScreenFiles = new Map(
    EXPECTED_SCREENS.map(([nodeId, name]) => [nodeId, `screens/${name}.png`])
  );
  const screenEntries = manifest.entries.filter((entry) => entry?.category === "screen");
  if (screenEntries.length !== EXPECTED_SCREENS.length)
    errors.push("Manifest must contain exactly 12 screen entries");
  const observedScreenIds = new Set(screenEntries.map((entry) => entry.nodeId));
  for (const [nodeId, expectedFile] of expectedScreenFiles) {
    const screen = screenEntries.find((entry) => entry.nodeId === nodeId);
    if (!screen) errors.push(`Missing approved screen node ID: ${nodeId}`);
    else if (
      normalizedPath(screen.file) !== expectedFile ||
      screen.figmaName !== basename(expectedFile, ".png")
    ) {
      errors.push(`Screen ${nodeId} must use normalized export ${expectedFile}`);
    }
  }
  for (const nodeId of observedScreenIds) {
    if (!expectedScreenFiles.has(nodeId)) errors.push(`Unapproved screen node ID: ${nodeId}`);
  }

  const variants = manifest.missingVariants;
  if (
    !Array.isArray(variants) ||
    variants.length !== REQUIRED_MISSING_VARIANTS.length ||
    !REQUIRED_MISSING_VARIANTS.every((variant) => variants.includes(variant))
  ) {
    errors.push(`missingVariants must declare: ${REQUIRED_MISSING_VARIANTS.join(", ")}`);
  }
  return { screenCount: screenEntries.length, errors };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const root = process.argv[2];
  if (!root) {
    console.error(
      "Usage: node infrastructure/scripts/verify-public-design-export.mjs <export-root>"
    );
    process.exitCode = 1;
  } else {
    const result = await verifyPublicDesignExport(root);
    if (result.errors.length > 0) {
      console.error(result.errors.join("\n"));
      process.exitCode = 1;
    } else {
      console.log(`Public design export verified: ${result.screenCount} screens.`);
    }
  }
}
