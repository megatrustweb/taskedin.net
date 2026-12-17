import type { PrismaClient } from "@taskedin/database/client";

import { canonicalStringify, semanticFingerprint, sha256Hex } from "./canonical.js";
import type { NaturalKey, SyncEntityKind } from "./contracts.js";
import { buildNaturalKeyIndex } from "./natural-keys.js";
import { loadSourceSnapshot, type ContentSyncSnapshot } from "./prisma-snapshot.js";
import { collectAndRewriteReferences, createSourceReferenceRegistry } from "./reference-map.js";

export interface SyncSelection {
  naturalKeys?: readonly NaturalKey[];
}

export interface SemanticEntityFingerprint {
  count: number;
  sha256: string;
}

export interface SemanticFingerprintReport {
  overallSha256: string;
  totalSelected: number;
  totalExcluded: number;
  entities: Partial<Record<SyncEntityKind, SemanticEntityFingerprint>>;
}

const FINGERPRINT_COLLECTIONS = [
  ["widget", "widgetDefinitions"],
  ["block", "blockDefinitions"],
  ["template", "templates"],
  ["template-section", "templateSections"],
  ["page", "pages"],
  ["page-widget", "pageWidgets"],
  ["popup", "popupCampaigns"],
  ["media", "mediaFiles"]
] as const;

const OMITTED_FIELDS = new Set([
  "id",
  "createdById",
  "updatedById",
  "uploadedById",
  "createdAt",
  "updatedAt",
  "storageProvider",
  "bucket",
  "publicUrl",
  "version",
  "folderId"
]);

const sanitize = (row: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(row).filter(([key]) => !OMITTED_FIELDS.has(key)));

export const buildSemanticFingerprintReportFromSnapshot = (
  snapshot: ContentSyncSnapshot,
  selection: SyncSelection = {}
): SemanticFingerprintReport => {
  const index = buildNaturalKeyIndex(snapshot);
  const registry = createSourceReferenceRegistry(
    [...index.byNaturalKey.values()].map(({ sourceId, kind, naturalKey }) => ({
      sourceId,
      kind,
      naturalKey
    }))
  );
  const selectedKeys = selection.naturalKeys ? new Set(selection.naturalKeys) : null;
  const foundKeys = new Set<NaturalKey>();
  const entities: Partial<Record<SyncEntityKind, SemanticEntityFingerprint>> = {};
  const aggregateRows: Array<{ kind: SyncEntityKind; naturalKey: NaturalKey; sha256: string }> = [];
  let eligible = 0;

  for (const [kind, collection] of FINGERPRINT_COLLECTIONS) {
    const rows: Array<{ naturalKey: NaturalKey; sha256: string }> = [];
    for (const row of snapshot[collection]) {
      if (index.excludedSourceIds.has(row.id)) continue;
      const naturalKey = index.bySourceId.get(row.id);
      if (!naturalKey) continue;
      eligible += 1;
      if (selectedKeys && !selectedKeys.has(naturalKey)) continue;
      foundKeys.add(naturalKey);
      const rewritten = collectAndRewriteReferences(sanitize(row), registry);
      rows.push({ naturalKey, sha256: semanticFingerprint(rewritten.value) });
    }
    if (rows.length > 0) {
      rows.sort((left, right) => left.naturalKey.localeCompare(right.naturalKey));
      entities[kind] = { count: rows.length, sha256: sha256Hex(canonicalStringify(rows)) };
      aggregateRows.push(...rows.map((row) => ({ kind, ...row })));
    }
  }
  if (selectedKeys) {
    const missing = [...selectedKeys].filter((key) => !foundKeys.has(key));
    if (missing.length > 0)
      throw new Error(`Fingerprint selection is missing ${missing.join(", ")}`);
  }
  aggregateRows.sort((left, right) =>
    `${left.kind}:${left.naturalKey}`.localeCompare(`${right.kind}:${right.naturalKey}`)
  );
  return {
    overallSha256: sha256Hex(canonicalStringify(aggregateRows)),
    totalSelected: aggregateRows.length,
    totalExcluded: eligible - aggregateRows.length,
    entities
  };
};

export const buildSemanticFingerprintReport = async (
  prisma: PrismaClient,
  selection: SyncSelection = {}
): Promise<SemanticFingerprintReport> =>
  buildSemanticFingerprintReportFromSnapshot(await loadSourceSnapshot(prisma), selection);

interface AppliedMigrationRow {
  migration_name: string;
}

interface SchemaFingerprintRow {
  kind: string;
  identity: string;
  definition: string;
}

export const buildMigrationFingerprint = async (prisma: PrismaClient): Promise<string> => {
  const migrations = await prisma.$queryRawUnsafe<AppliedMigrationRow[]>(
    'SELECT "migration_name" FROM "_prisma_migrations" WHERE "finished_at" IS NOT NULL AND "rolled_back_at" IS NULL ORDER BY "migration_name" ASC'
  );
  const schema = await prisma.$queryRawUnsafe<SchemaFingerprintRow[]>(`
    WITH schema_objects AS (
      SELECT
        'table'::text AS kind,
        n.nspname || '.' || c.relname AS identity,
        c.relkind::text AS definition
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'S')

      UNION ALL

      SELECT
        'column'::text,
        n.nspname || '.' || c.relname || '.' || a.attname,
        concat_ws('|',
          a.attnum::text,
          pg_catalog.format_type(a.atttypid, a.atttypmod),
          a.attnotnull::text,
          coalesce(pg_get_expr(d.adbin, d.adrelid), ''),
          coalesce(coll.collname, '')
        )
      FROM pg_attribute a
      JOIN pg_class c ON c.oid = a.attrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      LEFT JOIN pg_attrdef d ON d.adrelid = a.attrelid AND d.adnum = a.attnum
      LEFT JOIN pg_collation coll ON coll.oid = a.attcollation
      WHERE n.nspname = 'public'
        AND c.relkind IN ('r', 'p', 'v', 'm')
        AND a.attnum > 0
        AND NOT a.attisdropped

      UNION ALL

      SELECT
        'constraint'::text,
        n.nspname || '.' || c.relname || '.' || con.conname,
        pg_get_constraintdef(con.oid, true)
      FROM pg_constraint con
      JOIN pg_class c ON c.oid = con.conrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'

      UNION ALL

      SELECT
        'index'::text,
        n.nspname || '.' || table_class.relname || '.' || index_class.relname,
        pg_get_indexdef(index_row.indexrelid, 0, true)
      FROM pg_index index_row
      JOIN pg_class table_class ON table_class.oid = index_row.indrelid
      JOIN pg_class index_class ON index_class.oid = index_row.indexrelid
      JOIN pg_namespace n ON n.oid = table_class.relnamespace
      WHERE n.nspname = 'public'

      UNION ALL

      SELECT
        'enum'::text,
        n.nspname || '.' || t.typname || '.' || e.enumsortorder::text,
        e.enumlabel
      FROM pg_type t
      JOIN pg_namespace n ON n.oid = t.typnamespace
      JOIN pg_enum e ON e.enumtypid = t.oid
      WHERE n.nspname = 'public'

      UNION ALL

      SELECT
        'function'::text,
        n.nspname || '.' || p.proname || '(' || pg_get_function_identity_arguments(p.oid) || ')',
        pg_get_functiondef(p.oid)
      FROM pg_proc p
      JOIN pg_namespace n ON n.oid = p.pronamespace
      WHERE n.nspname = 'public'

      UNION ALL

      SELECT
        'trigger'::text,
        n.nspname || '.' || c.relname || '.' || t.tgname,
        pg_get_triggerdef(t.oid, true)
      FROM pg_trigger t
      JOIN pg_class c ON c.oid = t.tgrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND NOT t.tgisinternal

      UNION ALL

      SELECT
        'view'::text,
        n.nspname || '.' || c.relname,
        pg_get_viewdef(c.oid, true)
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relkind IN ('v', 'm')
    )
    SELECT kind, identity, definition
    FROM schema_objects
    ORDER BY kind ASC, identity ASC, definition ASC
  `);
  return sha256Hex(canonicalStringify({ migrations, schema }));
};
