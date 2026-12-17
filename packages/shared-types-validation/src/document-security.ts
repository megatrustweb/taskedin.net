export type DocumentSecurityTarget = "admin" | "public";

export interface DocumentSecurityContextOptions {
  adminSiteUrl?: string;
  deploymentEnvironment?: string;
  nonce?: string;
  pathname: string;
  publicSiteUrl?: string;
  requestHost?: string | null;
  target: DocumentSecurityTarget;
}

export interface DocumentSecurityContext {
  contentSecurityPolicy: string;
  nonce: string;
}

const noncePattern = /^[A-Za-z0-9_-]{16,128}$/u;

function deploymentAllowsLocalHttp(environment?: string) {
  return environment === "development" || environment === "local" || environment === "test";
}

function exactTrustedOrigin(value: string | undefined, environment?: string) {
  if (!value) return undefined;
  const candidate = value.trim().replace(/\/$/u, "");

  try {
    const parsed = new URL(candidate);
    const localHttp = parsed.protocol === "http:" && deploymentAllowsLocalHttp(environment);
    if (
      (parsed.protocol !== "https:" && !localHttp) ||
      parsed.origin !== candidate ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== "/" ||
      parsed.search ||
      parsed.hash
    ) {
      return undefined;
    }
    return parsed.origin;
  } catch {
    return undefined;
  }
}

// A local dual-host run can be opened through loopback or its configured LAN address.
// Select one exact pair per request. Never reflect an arbitrary Host into the policy.
export function resolveDocumentFrameOrigins(
  options: Omit<DocumentSecurityContextOptions, "nonce" | "pathname">
) {
  const adminOrigin = exactTrustedOrigin(options.adminSiteUrl, options.deploymentEnvironment);
  const publicOrigin = exactTrustedOrigin(options.publicSiteUrl, options.deploymentEnvironment);
  const configured = { adminOrigin, publicOrigin };
  if (!deploymentAllowsLocalHttp(options.deploymentEnvironment) || !adminOrigin || !publicOrigin)
    return configured;

  const admin = new URL(adminOrigin);
  const site = new URL(publicOrigin);
  if (
    admin.protocol !== "http:" ||
    site.protocol !== "http:" ||
    admin.hostname !== site.hostname ||
    !admin.port ||
    !site.port ||
    admin.port === site.port
  )
    return configured;

  const port = options.target === "admin" ? admin.port : site.port;
  const loopback = ["localhost", "127.0.0.1", "[::1]"].find(
    (host) => options.requestHost === `${host}:${port}`
  );
  if (!loopback) return configured;
  admin.hostname = loopback;
  site.hostname = loopback;
  return { adminOrigin: admin.origin, publicOrigin: site.origin };
}

function createNonce() {
  return globalThis.crypto.randomUUID().replaceAll("-", "");
}

function scriptSources(target: DocumentSecurityTarget, nonce: string, environment?: string) {
  return [
    "'self'",
    `'nonce-${nonce}'`,
    "'strict-dynamic'",
    ...(deploymentAllowsLocalHttp(environment) ? ["'unsafe-eval'"] : []),
    ...(target === "public"
      ? ["https://www.googletagmanager.com", "https://challenges.cloudflare.com"]
      : [])
  ];
}

export function createDocumentSecurityContext(
  options: DocumentSecurityContextOptions
): DocumentSecurityContext {
  const nonce = options.nonce ?? createNonce();
  if (!noncePattern.test(nonce)) throw new Error("Document script nonce is invalid.");

  const { adminOrigin, publicOrigin } = resolveDocumentFrameOrigins(options);
  const isPublic = options.target === "public";
  const frameAncestors =
    isPublic && options.pathname === "/admin-preview" && adminOrigin ? adminOrigin : "'none'";
  const frameSources = isPublic
    ? ["'self'", "https://challenges.cloudflare.com"]
    : ["'self'", ...(publicOrigin ? [publicOrigin] : [])];
  const connectSources = isPublic
    ? [
        "'self'",
        "https://www.google-analytics.com",
        "https://region1.google-analytics.com",
        "https://www.googletagmanager.com",
        "https://challenges.cloudflare.com"
      ]
    : ["'self'"];

  const directives = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    `frame-ancestors ${frameAncestors}`,
    `script-src ${scriptSources(options.target, nonce, options.deploymentEnvironment).join(" ")}`,
    "script-src-attr 'none'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "media-src 'self' data: blob: https:",
    `connect-src ${connectSources.join(" ")}`,
    `frame-src ${frameSources.join(" ")}`,
    "form-action 'self'",
    "manifest-src 'self'",
    "worker-src 'self' blob:"
  ];

  return { contentSecurityPolicy: directives.join("; "), nonce };
}
