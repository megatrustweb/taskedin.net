import { dirname, isAbsolute, join, posix, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const LOCAL_MEDIA_PUBLIC_PREFIX = "/uploads/";
export const BACKEND_REPOSITORY_ROOT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../../../.."
);

interface ResolveLocalMediaPathsOptions {
  repositoryRoot?: string;
  configuredUploadDirectory?: string;
}

function normalizeRelativeMediaPath(relativePath: string): string {
  const trimmed = relativePath.trim();
  const normalized = trimmed.replaceAll("\\", "/");
  const segments = normalized.split("/");
  if (
    !trimmed ||
    trimmed !== relativePath ||
    isAbsolute(trimmed) ||
    /^[a-zA-Z]:\//.test(normalized) ||
    segments.some((segment) => !segment || segment === "." || segment === "..")
  ) {
    throw new Error("A safe relative media path is required.");
  }
  return segments.join("/");
}

export function resolveLocalMediaPaths(options: ResolveLocalMediaPathsOptions = {}): {
  publicPrefix: string;
  uploadRoot: string;
} {
  const repositoryRoot = resolve(options.repositoryRoot ?? BACKEND_REPOSITORY_ROOT);
  const configured = options.configuredUploadDirectory ?? process.env.MEDIA_LOCAL_UPLOAD_DIR;
  const uploadRoot = configured
    ? isAbsolute(configured)
      ? resolve(configured)
      : resolve(repositoryRoot, configured)
    : join(repositoryRoot, "uploads");

  return { publicPrefix: LOCAL_MEDIA_PUBLIC_PREFIX, uploadRoot };
}

export function toLocalMediaPublicUrl(relativePath: string): string {
  return posix.join(LOCAL_MEDIA_PUBLIC_PREFIX, normalizeRelativeMediaPath(relativePath));
}

export function toLocalMediaStorageKey(relativePath: string): string {
  return posix.join("local", normalizeRelativeMediaPath(relativePath));
}

export function resolveLocalMediaFilePath(
  storageKey: string,
  options: ResolveLocalMediaPathsOptions = {}
): string | null {
  if (storageKey.startsWith("s3/")) return null;
  const relativePath = normalizeRelativeMediaPath(
    storageKey.startsWith("local/") ? storageKey.slice("local/".length) : storageKey
  );
  const { uploadRoot } = resolveLocalMediaPaths(options);
  const resolvedRoot = resolve(uploadRoot);
  const resolvedFile = resolve(resolvedRoot, relativePath);
  const rootPrefix = `${resolvedRoot}${process.platform === "win32" ? "\\" : "/"}`;
  return resolvedFile.startsWith(rootPrefix) ? resolvedFile : null;
}

interface HeaderResponse {
  setHeader(name: string, value: string): unknown;
}

const immutableChecksumFilePattern = /[\\/]public-design[\\/][a-f0-9]{64}\.[a-z0-9]+$/i;

export function applyLocalMediaResponseHeaders(
  response: HeaderResponse,
  servedFilePath: string
): void {
  response.setHeader("Access-Control-Allow-Origin", "*");
  response.setHeader("X-Content-Type-Options", "nosniff");
  response.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
  response.setHeader(
    "Cache-Control",
    immutableChecksumFilePattern.test(servedFilePath)
      ? "public, max-age=31536000, immutable"
      : "public, max-age=3600"
  );
}
