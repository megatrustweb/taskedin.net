const maximumPublicUrlLength = 2_048;
const traversalSegmentPattern = /(?:^|\/)\.{1,2}(?:\/|$)/;
const samePageAnchorPattern = /^#[A-Za-z][A-Za-z0-9_-]{0,127}$/;

function hasControlCharacter(value: string): boolean {
  return Array.from(value).some((character) => {
    const codePoint = character.codePointAt(0) ?? 0;
    return codePoint <= 31 || (codePoint >= 127 && codePoint <= 159);
  });
}

function firstDelimiterIndex(value: string, delimiters: readonly string[], start: number): number {
  return delimiters.reduce((first, delimiter) => {
    const index = value.indexOf(delimiter, start);
    return index === -1 ? first : Math.min(first, index);
  }, value.length);
}

function isolateLiteralRawPath(value: string): string | null {
  if (value.startsWith("/")) {
    return value.slice(0, firstDelimiterIndex(value, ["?", "#"], 0));
  }

  const schemeEnd = value.indexOf("://");
  if (schemeEnd <= 0) return null;

  const authorityStart = schemeEnd + 3;
  const authorityEnd = firstDelimiterIndex(value, ["/", "?", "#"], authorityStart);
  if (value[authorityEnd] !== "/") return "/";

  return value.slice(authorityEnd, firstDelimiterIndex(value, ["?", "#"], authorityEnd));
}

function hasSafeDecodedPublicPath(rawPath: string): boolean {
  let decodedPath = rawPath;
  try {
    for (let pass = 0; pass < 16; pass += 1) {
      if (
        !decodedPath.startsWith("/") ||
        decodedPath.includes("//") ||
        hasControlCharacter(decodedPath) ||
        decodedPath.includes("\\") ||
        traversalSegmentPattern.test(decodedPath)
      ) {
        return false;
      }

      const next = decodeURIComponent(decodedPath);
      if (next === decodedPath) return true;
      if (next.includes("?") || next.includes("#")) return false;
      decodedPath = next;
    }
    return false;
  } catch {
    return false;
  }
}

function isWellFormedPublicUrl(value: string): boolean {
  return (
    value.length <= maximumPublicUrlLength &&
    value === value.trim() &&
    !hasControlCharacter(value) &&
    !value.includes("\\")
  );
}

export function isSafePublicInternalUrl(value: string): boolean {
  if (!isWellFormedPublicUrl(value) || !value.startsWith("/") || value.startsWith("//")) {
    return false;
  }

  const rawPath = isolateLiteralRawPath(value);
  if (rawPath === null || !hasSafeDecodedPublicPath(rawPath)) return false;

  try {
    return new URL(value, "https://public-url.invalid").origin === "https://public-url.invalid";
  } catch {
    return false;
  }
}

export function isTrustpilotProfileUrl(value: string): boolean {
  if (!isSafePublicHttpUrl(value)) return false;
  const url = new URL(value);
  return (
    url.protocol === "https:" &&
    !url.port &&
    !url.username &&
    !url.password &&
    /^(?:(?:www|[a-z]{2})\.)?trustpilot\.com$/.test(url.hostname) &&
    /^\/review\/[a-z0-9-]+(?:\.[a-z0-9-]+)+\/?$/i.test(url.pathname)
  );
}

export function isSafePublicHttpUrl(value: string): boolean {
  if (!isWellFormedPublicUrl(value) || value.startsWith("/")) return false;

  const rawPath = isolateLiteralRawPath(value);
  if (rawPath === null || !hasSafeDecodedPublicPath(rawPath)) return false;

  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function isSafePublicSamePageAnchor(value: string): boolean {
  return value.length <= 129 && samePageAnchorPattern.test(value);
}

/** URL.hostname normalizes short IPv4 and IPv6 spellings before this check. */
export function isLocalSiteHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    /^127\.\d+\.\d+\.\d+$/.test(host) ||
    host === "0.0.0.0" ||
    host === "[::]" ||
    host === "[::1]" ||
    /^\[::ffff:7f[\da-f]{2}:/.test(host)
  );
}

/** Local media saved as absolute links in older databases uses the current site's upload route. */
export function currentUploadUrl(value: string): string {
  if (!/^https?:\/\//i.test(value) || !isSafePublicHttpUrl(value)) return value;
  const url = new URL(value);
  return isLocalSiteHost(url.hostname) && url.pathname.startsWith("/uploads/")
    ? url.pathname + url.search + url.hash
    : value;
}

// Both forms address the same object. Only the verified identifier and original
// extension participate in lookup, so previously shared filenames remain valid.
const uploadIdentity =
  "/uploads/(?:public-design/[a-f0-9]{64}|media/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12})";
const originalUpload = new RegExp("^(" + uploadIdentity + ")\\.([a-z0-9]{1,10})$", "u");
const namedUpload = new RegExp(
  "^(" + uploadIdentity + ")/([^/?#]{1,1200})\\.([a-z0-9]{1,10})$",
  "u"
);

export function namedUploadUrl(value: string, fileName: unknown, width?: number): string {
  const url = currentUploadUrl(value);
  const match = originalUpload.exec(originalUploadPath(url));
  if (!match || typeof fileName !== "string" || fileName.length > 255) return url;
  const stem = fileName
    .normalize("NFKC")
    .trim()
    .replace(/\.(?!(?:v|rev)?\d+$)[a-z0-9]{1,10}$/iu, "")
    .toLowerCase()
    .replace(/\p{M}+/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-|-$/gu, "");
  const slug = Array.from(stem).slice(0, 80).join("").replace(/-$/u, "");
  if (!slug) return url;
  const size = width && Number.isSafeInteger(width) && width > 0 ? "-" + width + "w" : "";
  return match[1] + "/" + encodeURIComponent(slug) + size + "." + match[2];
}

export function originalUploadPath(pathname: string): string {
  const match = namedUpload.exec(pathname);
  if (!match) return pathname;
  try {
    if (!/^[\p{L}\p{N}-]{1,100}$/u.test(decodeURIComponent(match[2]!))) return pathname;
  } catch {
    return pathname;
  }
  return match[1] + "." + match[3];
}

export function isLibraryRasterUrl(url: string, mimeType: string): boolean {
  const match = originalUpload.exec(originalUploadPath(url));
  if (!match) return false;
  const extension = match[2];
  if (extension === "jpg" || extension === "jpeg") return mimeType === "image/jpeg";
  return (
    (extension === "png" || extension === "webp" || extension === "avif") &&
    mimeType === "image/" + extension
  );
}

export function sanitizePublicInternalUrl(input: unknown): string | null {
  return typeof input === "string" && isSafePublicInternalUrl(input) ? input : null;
}

export function sanitizePublicCtaInternalUrl(input: unknown): string | null {
  return typeof input === "string" &&
    (isSafePublicInternalUrl(input) || isSafePublicSamePageAnchor(input))
    ? input
    : null;
}

export function sanitizePublicHttpUrl(input: unknown): string | null {
  return typeof input === "string" && isSafePublicHttpUrl(input) ? input : null;
}

export function sanitizePublicCanonicalUrl(input: unknown): string | null {
  return typeof input === "string" && (isSafePublicInternalUrl(input) || isSafePublicHttpUrl(input))
    ? input
    : null;
}
