import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename, extname, isAbsolute, join, posix, relative, resolve, win32 } from "node:path";
import type { MediaStorage } from "@taskedin/media";

export interface PublicDesignManifestEntry {
  file: string;
  format: string;
  byteSize: number;
  width?: number | null;
  height?: number | null;
  checksumSha256: string;
  sourceImageHash?: string | null;
  category: string;
  runtimeStatus: string;
  runtimeRole?: string;
  runtimeAliases?: string[];
  approvalNote?: string;
  altText?: { en?: string; ar?: string };
  focalPoint?: unknown;
  variants?: PublicDesignManifestVariant[];
  nodeId?: string;
}

export interface PublicDesignManifestVariant {
  file: string;
  format: string;
  byteSize: number;
  width: number;
  height: number;
  checksumSha256: string;
}

export interface PublicDesignManifest {
  schemaVersion: number;
  entries: PublicDesignManifestEntry[];
}

interface MediaFileUpsertClient {
  upsert(args: {
    where: { storageKey: string };
    create: Record<string, unknown>;
    update: Record<string, unknown>;
  }): Promise<{ id: string }>;
}

interface ImportPublicDesignMediaOptions {
  designRoot: string;
  storage: MediaStorage;
  manifest: PublicDesignManifest;
  mediaFile: MediaFileUpsertClient;
  allowedRuntimeRoles?: readonly string[];
}

interface VerifiedEntry {
  bytes: Buffer;
  entry: PublicDesignManifestEntry & { runtimeRole: string };
  extension: string;
  variants: VerifiedVariant[];
}

interface VerifiedVariant {
  bytes: Buffer;
  extension: string;
  variant: PublicDesignManifestVariant;
}

const checksumPattern = /^[a-f0-9]{64}$/;
export const selectedPublicDesignRuntimeRoles = [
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
] as const;
const mimeTypes: Record<string, string> = {
  avif: "image/avif",
  jpeg: "image/jpeg",
  jpg: "image/jpeg",
  png: "image/png",
  svg: "image/svg+xml",
  webp: "image/webp"
};
const responsiveVariantFormats = new Set(["avif", "jpeg", "jpg", "png", "webp"]);

export function resolvePublicDesignSeedPaths(options: { repositoryRoot: string }): {
  designRoot: string;
  manifestPath: string;
} {
  const repositoryRoot = resolve(options.repositoryRoot);
  const designRoot = join(repositoryRoot, "packages/database/prisma/seed/assets/public-design");
  return {
    designRoot,
    manifestPath: join(designRoot, "manifest.json")
  };
}

function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

function normalizeExtension(format: string, file: string): string {
  const extension = (format || extname(file).slice(1)).trim().toLowerCase();
  if (!/^[a-z0-9]+$/.test(extension) || !mimeTypes[extension]) {
    throw new Error(`Unsupported selected design media format: ${format}`);
  }
  return extension;
}

function canonicalizeSelectedBytes(bytes: Buffer, extension: string): Buffer {
  if (extension !== "svg") return bytes;
  return Buffer.from(bytes.toString("utf8").replaceAll("\r\n", "\n"), "utf8");
}

function resolveSelectedSource(designRoot: string, file: string): string {
  if (isAbsolute(file) || posix.isAbsolute(file) || win32.isAbsolute(file)) {
    throw new Error(`Selected design media must stay beneath the design root: ${file}`);
  }
  const normalizedRoot = resolve(designRoot);
  const sourcePath = resolve(normalizedRoot, file);
  const relation = relative(normalizedRoot, sourcePath);
  if (!relation || relation.startsWith("..") || isAbsolute(relation)) {
    throw new Error(`Selected design media must stay beneath the design root: ${file}`);
  }
  return sourcePath;
}

async function verifySelectedEntries(
  designRoot: string,
  manifest: PublicDesignManifest,
  allowedRuntimeRoles: readonly string[]
): Promise<VerifiedEntry[]> {
  const selected = manifest.entries.filter(
    (entry) => entry.runtimeStatus === "selected-local-seed"
  );
  const seenRoles = new Set<string>();
  const allowedRoles = new Set(allowedRuntimeRoles);
  const verified: VerifiedEntry[] = [];

  for (const entry of selected) {
    const runtimeRole = entry.runtimeRole?.trim();
    if (entry.runtimeAliases !== undefined && !Array.isArray(entry.runtimeAliases)) {
      throw new Error(
        `Every selected design media entry needs unique runtime aliases: ${entry.file}`
      );
    }
    if (!runtimeRole) {
      throw new Error(
        `Every selected design media entry needs a unique runtime role: ${entry.file}`
      );
    }
    const runtimeRoles = [runtimeRole, ...(entry.runtimeAliases ?? []).map((role) => role.trim())];
    if (runtimeRoles.some((role) => !role || seenRoles.has(role))) {
      throw new Error(
        `Every selected design media entry needs a unique runtime role: ${entry.file}`
      );
    }
    const unapprovedRole = runtimeRoles.find((role) => !allowedRoles.has(role));
    if (unapprovedRole) {
      throw new Error(`Selected design media is not an approved runtime role: ${unapprovedRole}`);
    }
    for (const role of runtimeRoles) seenRoles.add(role);
    const sourcePath = resolveSelectedSource(designRoot, entry.file);
    let bytes: Buffer;
    try {
      bytes = await readFile(sourcePath);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new Error(`Selected design media file is missing: ${entry.file}. ${message}`, {
        cause: error
      });
    }
    const extension = normalizeExtension(entry.format, entry.file);
    bytes = canonicalizeSelectedBytes(bytes, extension);
    const checksum = sha256(bytes);
    if (checksum !== entry.checksumSha256.toLowerCase()) {
      throw new Error(`Selected design media checksum mismatch: ${entry.file}`);
    }
    if (bytes.byteLength !== entry.byteSize) {
      throw new Error(`Selected design media byte-size mismatch: ${entry.file}`);
    }
    if (entry.variants !== undefined && !Array.isArray(entry.variants)) {
      throw new Error(`Selected design media variants must be an array: ${entry.file}`);
    }
    const variants: VerifiedVariant[] = [];
    for (const variant of entry.variants ?? []) {
      if (
        !Number.isInteger(variant.width) ||
        variant.width < 64 ||
        variant.width > 3840 ||
        !Number.isInteger(variant.height) ||
        variant.height < 1 ||
        variant.height > 3840
      ) {
        throw new Error(`Selected design media variant dimensions are invalid: ${variant.file}`);
      }
      const variantExtension = normalizeExtension(variant.format, variant.file);
      if (!responsiveVariantFormats.has(variantExtension)) {
        throw new Error(`Unsupported selected design media variant format: ${variant.format}`);
      }
      const variantPath = resolveSelectedSource(designRoot, variant.file);
      let variantBytes: Buffer;
      try {
        variantBytes = canonicalizeSelectedBytes(await readFile(variantPath), variantExtension);
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`Selected design media variant is missing: ${variant.file}. ${message}`, {
          cause: error
        });
      }
      const variantChecksum = sha256(variantBytes);
      if (variantChecksum !== variant.checksumSha256.toLowerCase()) {
        throw new Error(`Selected design media variant checksum mismatch: ${variant.file}`);
      }
      if (variantBytes.byteLength !== variant.byteSize) {
        throw new Error(`Selected design media variant byte-size mismatch: ${variant.file}`);
      }
      variants.push({ bytes: variantBytes, extension: variantExtension, variant });
    }
    for (const role of runtimeRoles) {
      verified.push({
        bytes,
        entry: { ...entry, runtimeRole: role },
        extension,
        variants
      });
    }
  }

  return verified;
}

function categoryForMimeType(mimeType: string): "IMAGE" | "VIDEO" | "PDF" | "DOCUMENT" {
  if (mimeType.startsWith("image/")) return "IMAGE";
  if (mimeType.startsWith("video/")) return "VIDEO";
  if (mimeType === "application/pdf") return "PDF";
  return "DOCUMENT";
}

export async function importPublicDesignMedia(
  options: ImportPublicDesignMediaOptions
): Promise<Record<string, string>> {
  const verified = await verifySelectedEntries(
    options.designRoot,
    options.manifest,
    options.allowedRuntimeRoles ?? selectedPublicDesignRuntimeRoles
  );
  const groups = new Map<string, VerifiedEntry[]>();
  for (const item of verified) {
    const checksum = item.entry.checksumSha256.toLowerCase();
    const group = groups.get(checksum) ?? [];
    group.push(item);
    groups.set(checksum, group);
  }

  const roleToId: Record<string, string> = {};

  for (const [checksum, group] of groups) {
    const extensions = [...new Set(group.map((item) => item.extension))];
    if (extensions.length !== 1) {
      throw new Error(`Duplicate checksum ${checksum} has conflicting media formats.`);
    }
    const first = group[0];
    if (!first) continue;
    const extension = extensions[0] as string;
    const mimeType = mimeTypes[extension] as string;
    if (!checksumPattern.test(checksum)) {
      throw new Error(`Invalid selected design media checksum: ${checksum}`);
    }
    const storageKey = posix.join("public-design", `${checksum}.${extension}`);
    const stored = await options.storage.put({
      storageKey,
      bytes: first.bytes,
      contentType: mimeType
    });

    const runtimeRoles = group.map((item) => item.entry.runtimeRole).sort();
    const applicationEnvironment = (process.env.APP_ENV ?? process.env.NODE_ENV ?? "development")
      .trim()
      .toLowerCase();
    const metadata: Record<string, unknown> = {
      localPlaceholder: stored.storageProvider === "LOCAL_PLACEHOLDER",
      approvalScope:
        applicationEnvironment === "staging"
          ? "staging-placeholder"
          : applicationEnvironment === "production"
            ? "production-replacement-required"
            : "local-development-placeholder",
      approvalNote:
        "Product/content approval or replacement is required before staging or production.",
      checksumSha256: checksum,
      runtimeRoles
    };
    if (first.entry.focalPoint !== undefined) metadata.focalPoint = first.entry.focalPoint;
    if (first.variants.length > 0) {
      metadata.variants = await Promise.all(
        first.variants.map(async ({ bytes, extension: variantExtension, variant }) => {
          const variantChecksum = variant.checksumSha256.toLowerCase();
          if (!checksumPattern.test(variantChecksum)) {
            throw new Error(`Invalid selected design media variant checksum: ${variantChecksum}`);
          }
          const storedVariant = await options.storage.put({
            storageKey: posix.join("public-design", `${variantChecksum}.${variantExtension}`),
            bytes,
            contentType: mimeTypes[variantExtension] as string
          });
          return {
            height: variant.height,
            mimeType: mimeTypes[variantExtension],
            url: storedVariant.publicUrl,
            width: variant.width
          };
        })
      );
    }

    const data = {
      storageProvider: stored.storageProvider,
      bucket: stored.bucket,
      storageKey: stored.storageKey,
      fileName: basename(first.entry.file),
      publicUrl: stored.publicUrl,
      mimeType,
      fileSize: first.bytes.byteLength,
      width: first.entry.width ?? null,
      height: first.entry.height ?? null,
      category: categoryForMimeType(mimeType),
      altTextAr: first.entry.altText?.ar ?? "",
      altTextEn: first.entry.altText?.en ?? "",
      metadata,
      deletedAt: null
    };
    const media = await options.mediaFile.upsert({
      where: { storageKey: stored.storageKey },
      create: data,
      update: data
    });
    for (const item of group) roleToId[item.entry.runtimeRole] = media.id;
  }

  return roleToId;
}
