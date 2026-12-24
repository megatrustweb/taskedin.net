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
    // Resolve the two managed filename aliases before forwarding ordinary upload paths.
    // No part of the display name is forwarded to object storage.
    for (const [folder, key] of [
      ["public-design", "[a-f0-9]{64}"],
      ["media", "[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}"]
    ]) {
      rewrites.push({
        source: `/uploads/${folder}/:key(${key})/:label([a-z0-9%-]{1,1200}).:ext([a-z0-9]{1,10})`,
        destination: `${target.origin}${pathPrefix}/${folder}/:key.:ext`
      });
    }
    rewrites.push({
      source: "/uploads/:path*",
      destination: `${target.origin}${pathPrefix}/:path*`
    });
  }

  return rewrites;
}
