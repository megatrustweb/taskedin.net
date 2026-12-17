import type { MediaStorage } from "@taskedin/media";

import { sha256Hex } from "./canonical.js";
import {
  CONTENT_SYNC_FORMAT_VERSION,
  type ArchiveSummary,
  type ContentSyncRecordV1,
  type ContentSyncRecordsV1,
  type NaturalKey,
  type ReferenceDescriptor,
  type SyncEntityKind
} from "./contracts.js";
import { buildNaturalKeyIndex } from "./natural-keys.js";
import { createContentArchive } from "./package-archive.js";
import type { ContentSyncSnapshot } from "./prisma-snapshot.js";
import { collectAndRewriteReferences, createSourceReferenceRegistry } from "./reference-map.js";

export interface ExportContentPackageOptions {
  snapshot: ContentSyncSnapshot;
  mediaStorage: Pick<MediaStorage, "read">;
  outputPath: string;
  sourceCommit: string;
  sourceMigrationFingerprint: string;
  createdAt?: string;
}

const TOP_LEVEL_OMITTED_FIELDS = new Set([
  "id",
  "createdById",
  "updatedById",
  "uploadedById",
  "createdAt",
  "updatedAt",
  "storageProvider",
  "bucket",
  "publicUrl",
  "version"
]);

const sanitizeRecord = (row: Record<string, unknown>, kind: SyncEntityKind) => {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (TOP_LEVEL_OMITTED_FIELDS.has(key)) continue;
    if (kind === "media" && key === "folderId") continue;
    result[key] = value;
  }
  return result;
};

const SYNCHRONIZED_COLLECTIONS = [
  ["widget", "widgetDefinitions"],
  ["block", "blockDefinitions"],
  ["template", "templates"],
  ["template-section", "templateSections"],
  ["page", "pages"],
  ["page-widget", "pageWidgets"],
  ["popup", "popupCampaigns"]
] as const;

const withRecordPath = (
  kind: SyncEntityKind,
  naturalKey: NaturalKey,
  reference: ReferenceDescriptor
): ReferenceDescriptor => ({
  ...reference,
  path: `${kind}/${naturalKey}${reference.path.slice(1)}`
});

export const exportContentPackage = async (
  options: ExportContentPackageOptions
): Promise<ArchiveSummary> => {
  const index = buildNaturalKeyIndex(options.snapshot);
  const registry = createSourceReferenceRegistry(
    [...index.byNaturalKey.values()].map(({ sourceId, kind, naturalKey }) => ({
      sourceId,
      kind,
      naturalKey
    }))
  );
  const records: Record<string, ContentSyncRecordV1[]> = {};
  const references: ReferenceDescriptor[] = [];

  for (const [kind, collection] of SYNCHRONIZED_COLLECTIONS) {
    const output: ContentSyncRecordV1[] = [];
    for (const row of options.snapshot[collection]) {
      if (index.excludedSourceIds.has(row.id)) continue;
      const naturalKey = index.bySourceId.get(row.id);
      if (!naturalKey) throw new Error(`Missing natural key for ${kind} source ${row.id}`);
      const rewritten = collectAndRewriteReferences(sanitizeRecord(row, kind), registry);
      references.push(
        ...rewritten.references.map((entry) => withRecordPath(kind, naturalKey, entry))
      );
      output.push({
        naturalKey,
        sourceId: row.id,
        data: rewritten.value as Record<string, unknown>
      });
    }
    records[kind] = output.sort((left, right) => left.naturalKey.localeCompare(right.naturalKey));
  }

  const referencedMediaIds = new Set(
    references.filter(({ kind }) => kind === "media").map(({ sourceId }) => sourceId)
  );
  const mediaRows = options.snapshot.mediaFiles
    .filter(({ id }) => referencedMediaIds.has(id))
    .sort((left, right) => left.storageKey.localeCompare(right.storageKey));
  const mediaMembers: Array<{ path: string; bytes: Uint8Array }> = [];
  const mediaRecords: ContentSyncRecordV1[] = [];
  for (const row of mediaRows) {
    const naturalKey = index.bySourceId.get(row.id);
    if (!naturalKey) throw new Error(`Missing natural key for media source ${row.id}`);
    const bytes = await options.mediaStorage.read(row.storageKey);
    if (bytes.byteLength !== row.fileSize) {
      throw new Error(`Media size mismatch for ${naturalKey}`);
    }
    const data = sanitizeRecord(row, "media");
    data.sha256 = sha256Hex(bytes);
    data.folderId = null;
    mediaRecords.push({ naturalKey, sourceId: row.id, data });
    mediaMembers.push({ path: `media/${row.storageKey}`, bytes });
  }
  records.media = mediaRecords;

  const typedRecords = records as ContentSyncRecordsV1;
  const counts = Object.fromEntries(
    Object.entries(typedRecords).map(([kind, rows]) => [kind, rows?.length ?? 0])
  );
  const selectedNaturalKeys = Object.values(typedRecords)
    .flatMap((rows) => rows?.map(({ naturalKey }) => naturalKey) ?? [])
    .sort();

  return createContentArchive({
    outputPath: options.outputPath,
    manifest: {
      formatVersion: CONTENT_SYNC_FORMAT_VERSION,
      sourceMigrationFingerprint: options.sourceMigrationFingerprint,
      sourceCommit: options.sourceCommit,
      createdAt: options.createdAt ?? new Date().toISOString(),
      selectedNaturalKeys,
      exclusions: [
        "block:home.cards_grid.featuresWheelV3",
        "template:test_new",
        "page:*:test",
        "page:*:test-block"
      ],
      counts,
      memberSha256: {}
    },
    records: typedRecords,
    references: references.sort((left, right) =>
      `${left.path}:${left.naturalKey}`.localeCompare(`${right.path}:${right.naturalKey}`)
    ),
    media: mediaMembers
  });
};
