import type { MediaStorage } from "@taskedin/media";

import { canonicalStringify, semanticFingerprint, sha256Hex } from "./canonical.js";
import {
  CONTENT_SYNC_FORMAT_VERSION,
  type ContentPackageV1,
  type ContentSyncRecordV1,
  type ContentSyncRecordsV1,
  type NaturalKey,
  type SyncPlanOperationV1,
  type SyncPlanV1
} from "./contracts.js";
import { buildNaturalKeyIndex } from "./natural-keys.js";
import type { ContentSyncSnapshot } from "./prisma-snapshot.js";
import { REFERENCE_TOKEN_PREFIX } from "./reference-map.js";
import { validatePackageSections } from "./section-validation.js";

export interface DryRunOptions {
  package: ContentPackageV1;
  targetSnapshot: ContentSyncSnapshot;
  targetMigrationFingerprint: string;
  targetMediaStorage?: Pick<MediaStorage, "read">;
  writeCapability?: () => unknown;
}

const SYNCHRONIZED_TARGET_COLLECTIONS = [
  ["widget", "widgetDefinitions"],
  ["block", "blockDefinitions"],
  ["template", "templates"],
  ["template-section", "templateSections"],
  ["page", "pages"],
  ["page-widget", "pageWidgets"],
  ["popup", "popupCampaigns"]
] as const;

const OMITTED_TARGET_FIELDS = new Set([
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

const sanitizeTargetRow = (row: Record<string, unknown>, media = false) =>
  Object.fromEntries(
    Object.entries(row).filter(
      ([key]) => !OMITTED_TARGET_FIELDS.has(key) && !(media && key === "folderId")
    )
  );

const deterministicTargetId = (packageHash: string, naturalKey: NaturalKey): string => {
  const hex = sha256Hex(`${packageHash}\0${naturalKey}`);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

const insertedTargetId = (record: ContentSyncRecordV1, packageHash: string): string => {
  if (record.naturalKey.startsWith("popup:")) {
    if (!UUID_PATTERN.test(record.sourceId) || record.naturalKey !== `popup:${record.sourceId}`) {
      throw new Error(`Invalid Popup Campaign identity: ${record.naturalKey}`);
    }
    return record.sourceId;
  }
  return deterministicTargetId(packageHash, record.naturalKey);
};

const rewriteTargetReferences = (
  value: unknown,
  targetIds: ReadonlyMap<NaturalKey, string>
): unknown => {
  if (typeof value === "string" && value.startsWith(REFERENCE_TOKEN_PREFIX)) {
    const naturalKey = value.slice(REFERENCE_TOKEN_PREFIX.length) as NaturalKey;
    const targetId = targetIds.get(naturalKey);
    if (!targetId) throw new Error(`Unresolved target reference: ${naturalKey}`);
    return targetId;
  }
  if (Array.isArray(value)) return value.map((item) => rewriteTargetReferences(item, targetIds));
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, rewriteTargetReferences(child, targetIds)])
    );
  }
  return value;
};

const packageWithResolvedData = (
  pkg: ContentPackageV1,
  targetIds: ReadonlyMap<NaturalKey, string>
): ContentPackageV1 => ({
  ...pkg,
  records: Object.fromEntries(
    Object.entries(pkg.records).map(([kind, rows]) => [
      kind,
      rows?.map((record) => {
        const data = rewriteTargetReferences(record.data, targetIds) as Record<string, unknown>;
        if (kind === "popup" && Array.isArray(data.targetPageIds)) {
          data.targetPageIds = [...data.targetPageIds].sort();
        }
        return { ...record, data };
      })
    ])
  ) as ContentSyncRecordsV1
});

const rowsById = (snapshot: ContentSyncSnapshot) =>
  new Map(
    Object.values(snapshot)
      .flat()
      .map((row) => [row.id, row] as const)
  );

export const createDryRunPlan = async (options: DryRunOptions): Promise<SyncPlanV1> => {
  const pkg = options.package;
  if (pkg.manifest.formatVersion !== CONTENT_SYNC_FORMAT_VERSION) {
    throw new Error(`Unsupported package format: ${pkg.manifest.formatVersion}`);
  }
  if (pkg.manifest.sourceMigrationFingerprint !== options.targetMigrationFingerprint) {
    throw new Error("Source and target migration fingerprints do not match");
  }
  const targetIndex = buildNaturalKeyIndex(options.targetSnapshot);
  const targetRowsById = rowsById(options.targetSnapshot);
  const targetIds = new Map<NaturalKey, string>();
  for (const [naturalKey, entry] of targetIndex.byNaturalKey) {
    targetIds.set(naturalKey, entry.sourceId);
  }
  for (const rows of Object.values(pkg.records)) {
    for (const record of rows ?? []) {
      if (!targetIds.has(record.naturalKey)) {
        targetIds.set(record.naturalKey, insertedTargetId(record, pkg.archiveSha256));
      }
    }
  }
  const resolvedPackage = packageWithResolvedData(pkg, targetIds);
  validatePackageSections(resolvedPackage, { targetIdsByNaturalKey: targetIds });

  const operations: SyncPlanOperationV1[] = [];
  const selected = new Set<NaturalKey>();
  for (const [kind, collection] of SYNCHRONIZED_TARGET_COLLECTIONS) {
    for (const record of resolvedPackage.records[kind] ?? []) {
      selected.add(record.naturalKey);
      const targetEntry = targetIndex.byNaturalKey.get(record.naturalKey);
      const targetRow = targetEntry ? targetRowsById.get(targetEntry.sourceId) : undefined;
      const sourceFingerprint = semanticFingerprint(record.data);
      const targetFingerprint = targetRow
        ? semanticFingerprint(sanitizeTargetRow(targetRow))
        : undefined;
      operations.push({
        kind,
        naturalKey: record.naturalKey,
        action: targetRow
          ? sourceFingerprint === targetFingerprint
            ? "noop"
            : "update"
          : "insert",
        targetId: targetIds.get(record.naturalKey)!,
        data: record.data,
        sourceFingerprint,
        targetFingerprint
      });
    }
    for (const targetRow of options.targetSnapshot[collection]) {
      const naturalKey = targetIndex.bySourceId.get(targetRow.id);
      if (!naturalKey || selected.has(naturalKey)) continue;
      const data = sanitizeTargetRow(targetRow);
      const fingerprint = semanticFingerprint(data);
      operations.push({
        kind,
        naturalKey,
        action: "preserve",
        targetId: targetRow.id,
        data,
        sourceFingerprint: fingerprint,
        targetFingerprint: fingerprint
      });
    }
  }

  const mediaActions: SyncPlanOperationV1[] = [];
  for (const record of resolvedPackage.records.media ?? []) {
    const memberPath = `media/${String(record.data.storageKey)}`;
    const bytes = pkg.media.get(memberPath);
    if (!bytes) throw new Error(`Package is missing media bytes: ${memberPath}`);
    const expectedHash = String(record.data.sha256);
    if (bytes.byteLength !== Number(record.data.fileSize) || sha256Hex(bytes) !== expectedHash) {
      throw new Error(`Package media checksum or size mismatch: ${record.naturalKey}`);
    }
    const targetEntry = targetIndex.byNaturalKey.get(record.naturalKey);
    const targetRow = targetEntry ? targetRowsById.get(targetEntry.sourceId) : undefined;
    const sourceComparable = { ...record.data };
    delete sourceComparable.sha256;
    delete sourceComparable.folderId;
    const sourceFingerprint = semanticFingerprint(sourceComparable);
    let targetFingerprint: string | undefined;
    let action: SyncPlanOperationV1["action"] = "insert";
    if (targetRow) {
      if (!options.targetMediaStorage) throw new Error("Target media storage is required");
      const existingBytes = await options.targetMediaStorage.read(String(record.data.storageKey));
      if (sha256Hex(existingBytes) !== expectedHash) {
        throw new Error(`Existing media bytes differ for ${record.naturalKey}`);
      }
      targetFingerprint = semanticFingerprint(sanitizeTargetRow(targetRow, true));
      action = sourceFingerprint === targetFingerprint ? "noop" : "update";
    }
    mediaActions.push({
      kind: "media",
      naturalKey: record.naturalKey,
      action,
      targetId: targetIds.get(record.naturalKey)!,
      data: record.data,
      sourceFingerprint,
      targetFingerprint
    });
  }

  operations.sort((left, right) => left.naturalKey.localeCompare(right.naturalKey));
  mediaActions.sort((left, right) => left.naturalKey.localeCompare(right.naturalKey));
  const unsignedPlan = {
    formatVersion: CONTENT_SYNC_FORMAT_VERSION,
    packageSha256: pkg.archiveSha256,
    targetMigrationFingerprint: options.targetMigrationFingerprint,
    operations,
    mediaActions,
    deletes: [] as never[]
  };
  return {
    ...unsignedPlan,
    planSha256: sha256Hex(canonicalStringify(unsignedPlan))
  };
};
