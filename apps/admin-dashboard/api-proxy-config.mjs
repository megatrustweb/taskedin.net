import { createSameOriginProxyRewrites } from "../../infrastructure/scripts/same-origin-proxy-config.mjs";

export function createApiProxyRewrites(apiProxyTarget, mediaProxyTarget) {
  return createSameOriginProxyRewrites({ apiProxyTarget, mediaProxyTarget });
}
