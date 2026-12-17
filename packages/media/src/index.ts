export type MediaFileCategory = "image" | "video" | "document" | "pdf" | "logo" | "favicon";

export interface AllowedUploadPolicy {
  category: MediaFileCategory;
  allowedMimeTypes: readonly string[];
  maxFileSizeBytes: number;
  requiresAltText: boolean;
  storageVisibility: "public" | "private";
}

export const defaultDevelopmentUploadPolicies: readonly AllowedUploadPolicy[] = [
  {
    category: "image",
    allowedMimeTypes: ["image/jpeg", "image/png", "image/webp", "image/avif"],
    maxFileSizeBytes: 5 * 1024 * 1024,
    requiresAltText: true,
    storageVisibility: "public"
  },
  {
    category: "pdf",
    allowedMimeTypes: ["application/pdf"],
    maxFileSizeBytes: 20 * 1024 * 1024,
    requiresAltText: false,
    storageVisibility: "public"
  }
] as const;

export { loadMediaStorageConfig } from "./storage/config.js";
export { createMediaStorage } from "./storage/factory.js";
export {
  encodeMediaStorageKey,
  LocalMediaStorage,
  normalizeMediaStorageKey
} from "./storage/local-media-storage.js";
export { S3MediaStorage } from "./storage/s3-media-storage.js";
export { normalizeMediaPublicBaseUrl } from "./storage/public-base-url.js";
export { MEDIA_STORAGE } from "./storage/types.js";
export type {
  LocalMediaStorageConfig,
  MediaStorage,
  MediaStorageConfig,
  MediaStorageProvider,
  PutMediaObjectInput,
  S3MediaStorageConfig,
  StoredMediaObject
} from "./storage/types.js";
