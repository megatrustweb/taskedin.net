import {
  isLocalSiteHost,
  isSafePublicInternalUrl
} from "@taskedin/shared-types-validation/public-url-sanitizers";

const LOCAL_API_BASE_URL = "http://localhost:4000/api/v1";

function validateApiBaseUrl(candidate: string, variableName: string, allowRootRelative: boolean) {
  if (
    allowRootRelative &&
    isSafePublicInternalUrl(candidate) &&
    !/[?#]/.test(candidate) &&
    candidate !== "/"
  ) {
    return candidate.replace(/\/+$/, "");
  }

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new Error(`${variableName} must be an absolute HTTP(S) URL`);
  }

  if (
    (url.protocol !== "http:" && url.protocol !== "https:") ||
    url.username !== "" ||
    url.password !== "" ||
    url.search !== "" ||
    url.hash !== ""
  ) {
    throw new Error(
      `${variableName} must be an HTTP(S) URL without credentials, a query, or a fragment`
    );
  }

  return candidate.replace(/\/+$/, "");
}

export function getPublicApiBaseUrl(): string {
  const base = validateApiBaseUrl(
    process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1",
    "NEXT_PUBLIC_API_BASE_URL",
    true
  );
  return base.startsWith("/") || !isLocalSiteHost(new URL(base).hostname) ? base : "/api/v1";
}

export function getApiBaseUrl(): string {
  const isBrowser = typeof window !== "undefined";
  if (isBrowser) return getPublicApiBaseUrl();

  const publicBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? LOCAL_API_BASE_URL;
  const candidate = process.env.API_INTERNAL_BASE_URL ?? publicBase;
  return validateApiBaseUrl(candidate, "API_INTERNAL_BASE_URL", false);
}
