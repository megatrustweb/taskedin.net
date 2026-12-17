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
