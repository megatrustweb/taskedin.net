import { createHash } from "node:crypto";
import { readFile, readdir } from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const requiredPublicDesignRuntimeRoles = [
  "app-store-badge-apple",
  "app-store-badge-google",
  "brand-logo-mark",
  "about-section-icon",
  "about-product-dashboard",
  "brand-header-logo",
  "brand-favicon",
  "brand-primary-logo",
  "blogs-featured-article",
  "contact-hero",
  "features-index-board",
  "home-blog-cover-1",
  "home-blog-cover-2",
  "home-blog-cover-3",
  "home-company-profile-background",
  "home-decision-clarity",
  "home-decision-makers",
  "home-hero-background",
  "home-hero-browser",
  "home-hero-mobile",
  "home-hero-orb-left",
  "home-hero-orb-right",
  "home-mobile-showcase",
  "home-store-download-devices",
  "home-platform-capabilities",
  "home-solution-slide-marketing",
  "home-solution-slide-sales",
  "home-solution-slide-product",
  "home-solution-slide-operations",
  "home-showcase-card-1",
  "home-showcase-card-2",
  "home-showcase-card-3",
  "home-showcase-card-4",
  "home-showcase-card-5",
  "home-showcase-card-6",
  "home-showcase-card-7",
  "home-showcase-card-8",
  "home-use-cases",
  "home-use-case-card-1",
  "home-use-case-card-2",
  "home-use-case-card-3",
  "home-use-case-card-4",
  "home-use-case-card-5",
  "home-use-case-card-6",
  "popup-saudi-night-city"
];

const checksumPattern = /^[a-f0-9]{64}$/;

function sha256(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

function canonicalize(bytes, extension) {
  return extension === "svg"
    ? Buffer.from(bytes.toString("utf8").replaceAll("\r\n", "\n"), "utf8")
    : bytes;
}

function manifestRoles(entry) {
  const aliases = Array.isArray(entry.runtimeAliases) ? entry.runtimeAliases : [];
  return [entry.runtimeRole, ...aliases].map((role) =>
    typeof role === "string" ? role.trim() : ""
  );
}

export async function findRuntimeSeedAssetFailures({
  assetRoot,
  requiredRuntimeRoles = requiredPublicDesignRuntimeRoles
}) {
  const normalizedRoot = resolve(assetRoot);
  const manifestPath = join(normalizedRoot, "manifest.json");
  const failures = [];
  let manifest;

  try {
    manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return [`Runtime asset manifest cannot be read: ${message}`];
  }

  if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.entries)) {
    return ["Runtime asset manifest must use schemaVersion 1 and contain an entries array."];
  }

  const requiredRoles = new Set(requiredRuntimeRoles);
  const seenRoles = new Set();
  const referencedFiles = new Set();

  for (const entry of manifest.entries) {
    const label = typeof entry.file === "string" ? entry.file : "<missing file>";
    if (entry.runtimeStatus !== "selected-local-seed") {
      failures.push(`Runtime asset has an invalid selection status: ${label}`);
    }
    if (entry.runtimeAliases !== undefined && !Array.isArray(entry.runtimeAliases)) {
      failures.push(`Runtime asset aliases must be an array: ${label}`);
    }
    for (const role of manifestRoles(entry)) {
      if (!role) {
        failures.push(`Runtime asset is missing a runtime role: ${label}`);
      } else if (seenRoles.has(role)) {
        failures.push(`Duplicate runtime role: ${role}`);
      } else {
        seenRoles.add(role);
        if (!requiredRoles.has(role)) failures.push(`Unexpected runtime role: ${role}`);
      }
    }

    if (typeof entry.file !== "string") continue;
    const assetPath = resolve(normalizedRoot, entry.file);
    const relation = relative(normalizedRoot, assetPath);
    if (!relation || relation.startsWith("..") || isAbsolute(relation)) {
      failures.push(`Runtime asset must stay beneath the runtime asset root: ${entry.file}`);
      continue;
    }

    const extension = typeof entry.format === "string" ? entry.format.trim().toLowerCase() : "";
    const checksum =
      typeof entry.checksumSha256 === "string" ? entry.checksumSha256.toLowerCase() : "";
    if (!/^[a-z0-9]+$/.test(extension) || !checksumPattern.test(checksum)) {
      failures.push(`Runtime asset has invalid format or checksum metadata: ${entry.file}`);
      continue;
    }

    const expectedFile = `files/${checksum}.${extension}`;
    if (entry.file.replaceAll("\\", "/") !== expectedFile) {
      failures.push(`Runtime asset path is not checksum-addressed: ${entry.file}`);
    }
    referencedFiles.add(expectedFile.slice("files/".length));

    let bytes;
    try {
      bytes = await readFile(assetPath);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push(`Runtime asset cannot be read: ${entry.file}. ${message}`);
      continue;
    }
    const canonicalBytes = canonicalize(bytes, extension);
    if (!bytes.equals(canonicalBytes)) {
      failures.push(`Runtime SVG asset is not line-ending canonicalized: ${entry.file}`);
    }
    if (sha256(canonicalBytes) !== checksum) {
      failures.push(`Runtime asset checksum mismatch: ${entry.file}`);
    }
    if (canonicalBytes.byteLength !== entry.byteSize) {
      failures.push(`Runtime asset byte-size mismatch: ${entry.file}`);
    }

    if (entry.variants !== undefined && !Array.isArray(entry.variants)) {
      failures.push(`Runtime asset variants must be an array: ${entry.file}`);
      continue;
    }
    for (const variant of entry.variants ?? []) {
      const variantLabel = typeof variant?.file === "string" ? variant.file : "<missing variant>";
      if (
        !Number.isInteger(variant?.width) ||
        variant.width < 64 ||
        variant.width > 3840 ||
        !Number.isInteger(variant?.height) ||
        variant.height < 1 ||
        variant.height > 3840
      ) {
        failures.push(`Runtime asset variant has invalid dimensions: ${variantLabel}`);
      }
      if (typeof variant?.file !== "string") continue;
      const variantPath = resolve(normalizedRoot, variant.file);
      const variantRelation = relative(normalizedRoot, variantPath);
      if (!variantRelation || variantRelation.startsWith("..") || isAbsolute(variantRelation)) {
        failures.push(
          `Runtime asset variant must stay beneath the runtime asset root: ${variant.file}`
        );
        continue;
      }
      const variantExtension =
        typeof variant.format === "string" ? variant.format.trim().toLowerCase() : "";
      const variantChecksum =
        typeof variant.checksumSha256 === "string" ? variant.checksumSha256.toLowerCase() : "";
      if (
        !/^(?:avif|jpe?g|png|webp)$/.test(variantExtension) ||
        !checksumPattern.test(variantChecksum)
      ) {
        failures.push(
          `Runtime asset variant has invalid format or checksum metadata: ${variant.file}`
        );
        continue;
      }
      const expectedVariantFile = `files/${variantChecksum}.${variantExtension}`;
      if (variant.file.replaceAll("\\", "/") !== expectedVariantFile) {
        failures.push(`Runtime asset variant path is not checksum-addressed: ${variant.file}`);
      }
      referencedFiles.add(expectedVariantFile.slice("files/".length));
      let variantBytes;
      try {
        variantBytes = await readFile(variantPath);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        failures.push(`Runtime asset variant cannot be read: ${variant.file}. ${message}`);
        continue;
      }
      if (sha256(variantBytes) !== variantChecksum) {
        failures.push(`Runtime asset variant checksum mismatch: ${variant.file}`);
      }
      if (variantBytes.byteLength !== variant.byteSize) {
        failures.push(`Runtime asset variant byte-size mismatch: ${variant.file}`);
      }
    }
  }

  for (const role of requiredRoles) {
    if (!seenRoles.has(role)) failures.push(`Required runtime role is missing: ${role}`);
  }

  try {
    const fileEntries = await readdir(join(normalizedRoot, "files"), { withFileTypes: true });
    for (const fileEntry of fileEntries) {
      if (!fileEntry.isFile() || !referencedFiles.has(fileEntry.name)) {
        failures.push(`Unreferenced runtime asset: files/${fileEntry.name}`);
      }
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    failures.push(`Runtime asset files directory cannot be read: ${message}`);
  }

  return failures.sort();
}

async function main() {
  const repositoryRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
  const assetRoot = process.argv[2]
    ? resolve(process.argv[2])
    : join(repositoryRoot, "packages/database/prisma/seed/assets/public-design");
  const failures = await findRuntimeSeedAssetFailures({ assetRoot });

  if (failures.length > 0) {
    console.error(failures.join("\n"));
    process.exitCode = 1;
    return;
  }

  console.log("Runtime seed asset verification passed.");
}

const entryPath = process.argv[1] ? resolve(process.argv[1]) : "";
if (entryPath === fileURLToPath(import.meta.url)) await main();
