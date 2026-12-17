import { encodeMediaStorageKey } from "@taskedin/media";

import { canonicalStringify, semanticFingerprint, sha256Hex } from "./canonical.js";
import type {
  ContentPackageV1,
  SyncEntityKind,
  SyncPlanOperationV1,
  SyncPlanV1
} from "./contracts.js";
import type { StagedMediaSet } from "./media-stage.js";
import { buildNaturalKeyIndex } from "./natural-keys.js";
import type { ContentSyncSnapshot } from "./prisma-snapshot.js";

interface WriteDelegate {
  create(args: { data: Record<string, unknown> }): Promise<unknown>;
  update(args: { where: { id: string }; data: Record<string, unknown> }): Promise<unknown>;
}

export interface ApplyTransaction {
  widgetDefinition: WriteDelegate;
  blockDefinition: WriteDelegate;
  template: WriteDelegate;
  templateSection: WriteDelegate;
  page: WriteDelegate;
  mediaFile: WriteDelegate;
  pageWidget: WriteDelegate;
  popupCampaign: WriteDelegate;
}

export interface ApplyPrismaClient {
  $transaction(
    callback: (transaction: ApplyTransaction) => Promise<void>,
    options?: { isolationLevel?: "Serializable"; maxWait?: number; timeout?: number }
  ): Promise<void>;
}

export interface ApplyPlanOptions {
  package: ContentPackageV1;
  plan: SyncPlanV1;
  prisma: ApplyPrismaClient;
  stagedMedia: StagedMediaSet;
  loadCurrentSnapshot(transaction: ApplyTransaction): Promise<ContentSyncSnapshot>;
  currentMigrationFingerprint: string;
  expectedPackageSha256: string;
  expectedPlanSha256: string;
}

export interface ApplyResult {
  inserted: number;
  updated: number;
  unchanged: number;
  preserved: number;
  packageSha256: string;
  planSha256: string;
}

const MODEL_BY_KIND: Readonly<Record<string, keyof ApplyTransaction>> = {
  widget: "widgetDefinition",
  block: "blockDefinition",
  template: "template",
  "template-section": "templateSection",
  page: "page",
  media: "mediaFile",
  "page-widget": "pageWidget",
  popup: "popupCampaign"
};

const WRITE_ORDER: readonly SyncEntityKind[] = [
  "widget",
  "block",
  "template",
  "template-section",
  "page",
  "media",
  "page-widget",
  "popup"
];

const VERSIONED_KINDS = new Set<SyncEntityKind>([
  "block",
  "template",
  "template-section",
  "page",
  "page-widget",
  "popup"
]);

const ACTOR_KINDS = new Set<SyncEntityKind>([
  "block",
  "template",
  "template-section",
  "page",
  "page-widget",
  "popup"
]);

const RETAINED_DATE_FIELDS: Partial<Record<SyncEntityKind, readonly string[]>> = {
  page: ["publishedAt", "scheduledAt"],
  media: ["deletedAt"],
  popup: ["activatedAt"]
};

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

const sanitizeTargetRow = (row: Record<string, unknown>, media: boolean) =>
  Object.fromEntries(
    Object.entries(row).filter(
      ([key]) => !OMITTED_TARGET_FIELDS.has(key) && !(media && key === "folderId")
    )
  );

const unsignedPlan = (plan: SyncPlanV1) => ({
  formatVersion: plan.formatVersion,
  packageSha256: plan.packageSha256,
  targetMigrationFingerprint: plan.targetMigrationFingerprint,
  operations: plan.operations,
  mediaActions: plan.mediaActions,
  deletes: plan.deletes
});

const assertStaticGates = (options: ApplyPlanOptions) => {
  const { plan, package: pkg } = options;
  if (plan.deletes.length > 0) throw new Error("Content sync apply never permits deletes");
  if (
    options.expectedPackageSha256 !== pkg.archiveSha256 ||
    plan.packageSha256 !== pkg.archiveSha256
  ) {
    throw new Error("Content package hash confirmation mismatch");
  }
  const calculatedPlanHash = sha256Hex(canonicalStringify(unsignedPlan(plan)));
  if (options.expectedPlanSha256 !== plan.planSha256 || calculatedPlanHash !== plan.planSha256) {
    throw new Error("Content sync plan hash confirmation mismatch");
  }
  if (
    options.currentMigrationFingerprint !== plan.targetMigrationFingerprint ||
    options.currentMigrationFingerprint !== pkg.manifest.sourceMigrationFingerprint
  ) {
    throw new Error("Migration fingerprint changed after dry-run");
  }
};

const currentRowsById = (snapshot: ContentSyncSnapshot) =>
  new Map(
    Object.values(snapshot)
      .flat()
      .map((row) => [row.id, row] as const)
  );

const assertNoTargetDrift = (snapshot: ContentSyncSnapshot, plan: SyncPlanV1) => {
  const index = buildNaturalKeyIndex(snapshot);
  const rows = currentRowsById(snapshot);
  for (const operation of [...plan.operations, ...plan.mediaActions]) {
    const existing = index.byNaturalKey.get(operation.naturalKey);
    if (operation.action === "insert") {
      if (existing) throw new Error(`Target drift: ${operation.naturalKey} now exists`);
      continue;
    }
    if (!existing || existing.sourceId !== operation.targetId) {
      throw new Error(`Target drift: identity changed for ${operation.naturalKey}`);
    }
    const row = rows.get(existing.sourceId);
    if (!row || !operation.targetFingerprint) {
      throw new Error(`Target drift: missing precondition for ${operation.naturalKey}`);
    }
    const currentFingerprint = semanticFingerprint(
      sanitizeTargetRow(row, operation.kind === "media")
    );
    if (currentFingerprint !== operation.targetFingerprint) {
      throw new Error(`Target drift: row changed for ${operation.naturalKey}`);
    }
  }
};

const pageDependencyOrder = (operations: readonly SyncPlanOperationV1[]) => {
  const pending = new Map(operations.map((operation) => [operation.targetId, operation]));
  const result: SyncPlanOperationV1[] = [];
  while (pending.size > 0) {
    const ready = [...pending.values()]
      .filter((operation) => {
        const parentId = operation.data.parentId;
        return parentId === null || parentId === undefined || !pending.has(String(parentId));
      })
      .sort((left, right) => left.naturalKey.localeCompare(right.naturalKey));
    if (ready.length === 0) throw new Error("Page write plan contains a parent cycle");
    for (const operation of ready) {
      pending.delete(operation.targetId);
      result.push(operation);
    }
  }
  return result;
};

const rehydrateRetainedDates = (
  kind: SyncEntityKind,
  source: Record<string, unknown>
): Record<string, unknown> => {
  const data = { ...source };
  for (const field of RETAINED_DATE_FIELDS[kind] ?? []) {
    const value = data[field];
    if (value === null || value === undefined || value instanceof Date) continue;
    if (typeof value !== "string") throw new Error(`Invalid ${kind} date field: ${field}`);
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) throw new Error(`Invalid ${kind} date field: ${field}`);
    data[field] = date;
  }
  return data;
};

const createData = (operation: SyncPlanOperationV1): Record<string, unknown> => {
  const data = rehydrateRetainedDates(operation.kind, operation.data);
  delete data.sha256;
  data.id = operation.targetId;
  if (ACTOR_KINDS.has(operation.kind)) {
    data.createdById = null;
    data.updatedById = null;
  }
  if (operation.kind === "media") {
    const storageKey = String(data.storageKey);
    data.storageProvider = "LOCAL_PLACEHOLDER";
    data.bucket = null;
    data.publicUrl = `/uploads/${encodeMediaStorageKey(storageKey)}`;
    data.folderId = null;
    data.uploadedById = null;
    data.createdById = null;
    data.updatedById = null;
  }
  if (operation.kind === "popup") preparePopupTargets(data, "create");
  return data;
};

const updateData = (operation: SyncPlanOperationV1): Record<string, unknown> => {
  const data = rehydrateRetainedDates(operation.kind, operation.data);
  delete data.sha256;
  if (operation.kind === "media") delete data.folderId;
  if (VERSIONED_KINDS.has(operation.kind)) data.version = { increment: 1 };
  if (operation.kind === "popup") preparePopupTargets(data, "update");
  return data;
};

const preparePopupTargets = (data: Record<string, unknown>, mode: "create" | "update") => {
  const rawTargetPageIds = data.targetPageIds;
  if (!Array.isArray(rawTargetPageIds) || rawTargetPageIds.some((id) => typeof id !== "string")) {
    throw new Error("Popup sync requires targetPageIds");
  }
  const create = rawTargetPageIds.map((pageId) => ({ pageId }));
  delete data.targetPageIds;
  if (mode === "update") data.targetPages = { deleteMany: {}, create };
  else if (create.length > 0) data.targetPages = { create };
};

export const applyContentSyncPlan = async (options: ApplyPlanOptions): Promise<ApplyResult> => {
  assertStaticGates(options);
  let promoted = false;
  const writableOperations = [...options.plan.operations, ...options.plan.mediaActions].filter(
    ({ action }) => action === "insert" || action === "update"
  );
  try {
    await options.prisma.$transaction(
      async (transaction) => {
        const current = await options.loadCurrentSnapshot(transaction);
        assertNoTargetDrift(current, options.plan);
        promoted = true;
        await options.stagedMedia.promote();

        for (const kind of WRITE_ORDER) {
          const matching = writableOperations.filter((operation) => operation.kind === kind);
          const ordered = kind === "page" ? pageDependencyOrder(matching) : matching;
          const delegateName = MODEL_BY_KIND[kind];
          if (!delegateName) throw new Error(`Unsupported synchronized entity kind: ${kind}`);
          const delegate = transaction[delegateName];
          for (const operation of ordered) {
            if (operation.action === "insert") {
              await delegate.create({ data: createData(operation) });
            } else {
              await delegate.update({
                where: { id: operation.targetId },
                data: updateData(operation)
              });
            }
          }
        }
      },
      { isolationLevel: "Serializable", maxWait: 10_000, timeout: 120_000 }
    );
  } catch (error) {
    if (promoted) await options.stagedMedia.rollbackPromotion();
    throw error;
  }
  await options.stagedMedia.cleanupAfterCommit();
  const all = [...options.plan.operations, ...options.plan.mediaActions];
  return {
    inserted: all.filter(({ action }) => action === "insert").length,
    updated: all.filter(({ action }) => action === "update").length,
    unchanged: all.filter(({ action }) => action === "noop").length,
    preserved: all.filter(({ action }) => action === "preserve").length,
    packageSha256: options.plan.packageSha256,
    planSha256: options.plan.planSha256
  };
};
