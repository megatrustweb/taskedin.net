import { applyLocalMediaResponseHeaders, resolveLocalMediaPaths } from "./local-media-paths.js";

export interface StaticAssetsApplication {
  useStaticAssets(
    root: string,
    options: {
      prefix: string;
      setHeaders: typeof applyLocalMediaResponseHeaders;
    }
  ): unknown;
}

export function registerLocalMediaStaticAssets(
  app: StaticAssetsApplication,
  configuredUploadDirectory?: string
): void {
  const localMedia = resolveLocalMediaPaths({ configuredUploadDirectory });
  app.useStaticAssets(localMedia.uploadRoot, {
    prefix: localMedia.publicPrefix,
    setHeaders: applyLocalMediaResponseHeaders
  });
}
