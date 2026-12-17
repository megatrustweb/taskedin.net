export const CONTENT_SYNC_FORMAT_VERSION = 1 as const;

export type JsonPrimitive = string | number | boolean | null;
export type JsonValue = JsonPrimitive | JsonValue[] | { [key: string]: JsonValue };

export type SyncEntityKind =
  | "widget"
  | "block"
  | "template"
  | "template-section"
  | "page"
  | "page-widget"
  | "popup"
  | "media"
  | "external-link"
  | "faq-category"
  | "faq-item"
  | "onboarding-category"
  | "onboarding-video"
  | "feature"
  | "feature-category"
  | "blog"
  | "blog-category"
  | "blog-tag"
  | "pricing-plan"
  | "pricing-module"
  | "pricing-row";

export type NaturalKey = `${SyncEntityKind}:${string}`;

export interface ReferenceDescriptor {
  path: string;
  sourceId: string;
  kind: SyncEntityKind;
  naturalKey: NaturalKey;
}

export interface ContentSyncRecordV1 {
  naturalKey: NaturalKey;
  sourceId: string;
  data: Record<string, unknown>;
}

export type ContentSyncRecordsV1 = Partial<Record<SyncEntityKind, readonly ContentSyncRecordV1[]>>;

export interface ContentSyncManifestV1 {
  formatVersion: typeof CONTENT_SYNC_FORMAT_VERSION;
  sourceMigrationFingerprint: string;
  sourceCommit: string;
  createdAt: string;
  selectedNaturalKeys: readonly NaturalKey[];
  exclusions: readonly string[];
  counts: Readonly<Record<string, number>>;
  memberSha256: Readonly<Record<string, string>>;
}

export interface ContentPackageV1 {
  manifest: ContentSyncManifestV1;
  records: ContentSyncRecordsV1;
  references: readonly ReferenceDescriptor[];
  media: ReadonlyMap<string, Uint8Array>;
  archiveSha256: string;
}

export type SyncPlanAction = "insert" | "update" | "noop" | "preserve";

export interface SyncPlanOperationV1 {
  kind: SyncEntityKind;
  naturalKey: NaturalKey;
  action: SyncPlanAction;
  targetId: string;
  data: Record<string, unknown>;
  sourceFingerprint: string;
  targetFingerprint?: string;
}

export interface SyncPlanV1 {
  formatVersion: typeof CONTENT_SYNC_FORMAT_VERSION;
  packageSha256: string;
  planSha256: string;
  targetMigrationFingerprint: string;
  operations: readonly SyncPlanOperationV1[];
  mediaActions: readonly SyncPlanOperationV1[];
  deletes: readonly never[];
}

export interface ArchiveMediaInput {
  path: string;
  bytes: Uint8Array;
}

export interface ArchiveInput {
  outputPath: string;
  manifest: ContentSyncManifestV1;
  records: ContentSyncRecordsV1;
  references: readonly ReferenceDescriptor[];
  media?: readonly ArchiveMediaInput[];
}

export interface ArchiveSummary {
  path: string;
  sha256: string;
  size: number;
  members: readonly string[];
}

export interface VerifiedArchive extends ContentPackageV1 {
  path: string;
  members: readonly string[];
}
