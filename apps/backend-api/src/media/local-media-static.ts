import { originalUploadPath } from "@taskedin/shared-types-validation";
import { applyLocalMediaResponseHeaders, resolveLocalMediaPaths } from "./local-media-paths.js";

export interface StaticAssetsApplication {
  use(handler: typeof resolveMediaAlias): unknown;
  useStaticAssets(
    root: string,
    options: {
      prefix: string;
      setHeaders: typeof applyLocalMediaResponseHeaders;
    }
  ): unknown;
}

function resolveMediaAlias(request: { url: string }, _response: unknown, next: () => void) {
  if (request.url.startsWith("/uploads/")) {
    const query = request.url.indexOf("?");
    const path = query < 0 ? request.url : request.url.slice(0, query);
    request.url = originalUploadPath(path) + request.url.slice(path.length);
  }
  next();
}

export function registerLocalMediaStaticAssets(
  app: StaticAssetsApplication,
  configuredUploadDirectory?: string
): void {
  const localMedia = resolveLocalMediaPaths({ configuredUploadDirectory });
  app.use(resolveMediaAlias);
  app.useStaticAssets(localMedia.uploadRoot, {
    prefix: localMedia.publicPrefix,
    setHeaders: applyLocalMediaResponseHeaders
  });
}
