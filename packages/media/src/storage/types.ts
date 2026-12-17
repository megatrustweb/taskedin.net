import type { Readable } from "node:stream";

export const MEDIA_STORAGE = Symbol.for("@taskedin/media/MediaStorage");

export type MediaStorageProvider = "LOCAL_PLACEHOLDER" | "S3";

export interface StoredMediaObject {
  storageProvider: MediaStorageProvider;
  bucket: string | null;
  storageKey: string;
  publicUrl: string;
}

interface PutMediaObjectBase {
  storageKey: string;
  contentType: string;
}

export type PutMediaObjectInput = PutMediaObjectBase &
  (
    | { bytes: Uint8Array; contentLength?: never; stream?: never }
    | { bytes?: never; contentLength: number; stream: Readable }
  );

export interface MediaStorage {
  probe?(): Promise<void>;
  size?(storageKey: string): Promise<number | null>;
  put(input: PutMediaObjectInput): Promise<StoredMediaObject>;
  read(storageKey: string): Promise<Uint8Array>;
  delete(storageKey: string): Promise<void>;
}

export interface LocalMediaStorageConfig {
  provider: "local";
  rootDirectory: string;
  publicPrefix: string;
}

export interface S3MediaStorageConfig {
  provider: "s3";
  endpoint: string;
  region: string;
  bucket: string;
  accessKeyId: string;
  secretAccessKey: string;
  publicBaseUrl: string;
  forcePathStyle: boolean;
}

export type MediaStorageConfig = LocalMediaStorageConfig | S3MediaStorageConfig;
