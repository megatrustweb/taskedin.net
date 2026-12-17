function parseHttpTarget(value, variableName) {
  let target;
  try {
    target = new URL(value);
  } catch (error) {
    throw new Error(`${variableName} must be a valid HTTP or HTTPS URL.`, { cause: error });
  }

  if (target.protocol !== "http:" && target.protocol !== "https:") {
    throw new Error(`${variableName} must be a valid HTTP or HTTPS URL.`);
  }

  return target;
}

export function createSameOriginProxyRewrites({ apiProxyTarget, mediaProxyTarget } = {}) {
  const rewrites = [];

  if (apiProxyTarget?.trim()) {
    const target = parseHttpTarget(apiProxyTarget, "API_PROXY_TARGET");
    rewrites.push({
      source: "/api/v1/:path*",
      destination: `${target.origin}/api/v1/:path*`
    });
  }

  if (mediaProxyTarget?.trim()) {
    const target = parseHttpTarget(mediaProxyTarget, "MEDIA_PROXY_TARGET");
    const pathPrefix = target.pathname.replace(/\/+$/, "");
    rewrites.push({
      source: "/uploads/:path*",
      destination: `${target.origin}${pathPrefix}/:path*`
    });
  }

  return rewrites;
}
