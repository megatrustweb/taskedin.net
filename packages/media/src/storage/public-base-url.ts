const maximumDecodePasses = 8;

function isSafeRootRelativePath(value: string): boolean {
  if (!/^\/(?!\/)/.test(value) || value === "/" || value.includes("?") || value.includes("#")) {
    return false;
  }

  let decoded = value;
  try {
    for (let pass = 0; pass < maximumDecodePasses; pass += 1) {
      const next = decodeURIComponent(decoded);
      if (next === decoded) break;
      decoded = next;
    }
  } catch {
    return false;
  }

  const segments = decoded.normalize("NFKC").replaceAll("\\", "/").split("/").slice(1);
  return segments.every((segment) => segment !== "" && segment !== "." && segment !== "..");
}

export function normalizeMediaPublicBaseUrl(value: string): string | null {
  const candidate = value.trim();
  const rootRelativeCandidate = candidate.replace(/\/+$/, "");
  if (isSafeRootRelativePath(rootRelativeCandidate)) return rootRelativeCandidate;

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return candidate.replace(/\/+$/, "");
  } catch {
    return null;
  }
}
