import { loadMediaStorageConfig } from "./config.js";
import { LocalMediaStorage } from "./local-media-storage.js";
import { S3MediaStorage } from "./s3-media-storage.js";
import type { MediaStorage } from "./types.js";

interface CreateMediaStorageOptions {
  environment?: Readonly<Record<string, string | undefined>>;
  repositoryRoot?: string;
}

export function createMediaStorage({
  environment = process.env,
  repositoryRoot = process.cwd()
}: CreateMediaStorageOptions = {}): MediaStorage {
  const config = loadMediaStorageConfig({ environment, repositoryRoot });
  return config.provider === "local" ? new LocalMediaStorage(config) : new S3MediaStorage(config);
}
