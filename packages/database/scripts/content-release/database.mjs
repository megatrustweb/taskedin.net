/** PostgreSQL adapter. SQL identifiers come only from the fixed scope. */
import { randomUUID } from "node:crypto";
import { authored, check, digest, marker, scope, workspace } from "./contract.mjs";

const { PrismaClient, Prisma } = workspace("database")("./generated/prisma-client/index.js");

export function client() {
  return new PrismaClient({ log: [], errorFormat: "minimal" });
}

const namedTable = (name) => {
  check(scope.includes(name) || name === "AppDownloadQrMetric", "invalid-table");
  return Prisma.raw('"' + name + '"');
};

export async function transaction(db, write, work) {
  return db.$transaction(
    async (tx) => {
      if (!write) await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      await tx.$executeRaw`SET LOCAL lock_timeout='5s'`;
      await tx.$executeRaw`SET LOCAL statement_timeout='35s'`;
      if (write) {
        await tx.$executeRaw(Prisma.sql`LOCK TABLE ${Prisma.join(scope.map(namedTable))},
     "AppDownloadQrMetric", "EditorialDraft","FormSubmission","PopupLeadSubmission",
     "StaffUser","StaffSession","SystemSecurityPolicy","AuditLog","_prisma_migrations"
     IN SHARE ROW EXCLUSIVE MODE`);
      }
      return work(tx);
    },
    { isolationLevel: write ? "Serializable" : "RepeatableRead", timeout: 120000, maxWait: 10000 }
  );
}

export async function schema(tx) {
  const migrations = await tx.$queryRaw`SELECT migration_name,finished_at IS NOT NULL AS complete
 FROM "_prisma_migrations" WHERE rolled_back_at IS NULL ORDER BY migration_name`;
  check(
    migrations.every((m) => m.complete) &&
      migrations.some((m) => m.migration_name === "20261224093000_merge_status_panel_hero"),
    "incomplete-migrations"
  );
  const columns = await tx.$queryRaw`SELECT table_name,column_name,udt_name,is_nullable
   FROM information_schema.columns WHERE table_schema=current_schema()
   ORDER BY table_name,column_name`;
  const fields = Object.fromEntries(
    scope.map((t) => [
      t,
      columns
        .filter((c) => c.table_name === t)
        .map((c) => c.column_name)
        .sort()
        .join()
    ])
  );
  check(Object.values(fields).every(Boolean), "missing-table");
  const version = digest({
    migrations,
    columns: columns.filter((c) => scope.includes(c.table_name))
  });
  return { fields, version };
}

export async function snapshot(tx) {
  const tables = {};
  for (const name of scope) {
    const [row] = await tx.$queryRaw(Prisma.sql`
    SELECT COALESCE(jsonb_agg(to_jsonb(t) ORDER BY to_jsonb(t)::text COLLATE "C"),'[]'::jsonb)::text AS data
    FROM ${namedTable(name)} t`);
    tables[name] = JSON.parse(row.data);
  }
  return tables;
}

export async function destination(tx) {
  const [record] =
    await tx.$queryRaw`SELECT "entityId" FROM "AuditLog" WHERE "action"=${marker} LIMIT 1`;
  if (record) return { receipt: record.entityId };
  const [info] =
    await tx.$queryRaw`SELECT current_database() AS db, (SELECT count(*)::int FROM "EditorialDraft") AS drafts`;
  check(!info.drafts, "save-or-discard-target-editorial-drafts-first");
  const { fields, version } = await schema(tx);
  const tables = await snapshot(tx);
  const metrics = await tx.$queryRaw`SELECT * FROM "AppDownloadQrMetric" ORDER BY id`;
  const staff =
    await tx.$queryRaw`SELECT id,"roleId",status::text,version FROM "StaffUser" ORDER BY id`;
  const submissions =
    await tx.$queryRaw`SELECT id,"requestTypeId","pricingPlanId" FROM "FormSubmission" WHERE "requestTypeId" IS NOT NULL OR "pricingPlanId" IS NOT NULL ORDER BY id`;
  const leads =
    await tx.$queryRaw`SELECT id,"pageId","popupCampaignId" FROM "PopupLeadSubmission" WHERE "pageId" IS NOT NULL OR "popupCampaignId" IS NOT NULL ORDER BY id`;
  const mfa =
    await tx.$queryRaw`SELECT "requiredMfaRoleIds" FROM "SystemSecurityPolicy" ORDER BY id`;
  return { info, fields, version, tables, metrics, staff, submissions, leads, mfa };
}

// JSON values are bound parameters. Record conversion respects PostgreSQL enums,
// dates, arrays, decimals and constraints. Cyclic page parents use one statement.
async function insert(tx, name, rows) {
  if (!rows.length) return;
  const table = namedTable(name);
  const count = await tx.$executeRaw(Prisma.sql`INSERT INTO ${table} SELECT * FROM
 jsonb_populate_recordset(NULL::${table},${JSON.stringify(rows)}::jsonb)`);
  check(count === rows.length, "record-count-" + name);
}

async function refreshAccess(tx, tables) {
  for (const p of tables.Permission) {
    await tx.permission.upsert({
      where: { key: p.key },
      update: { description: p.description },
      create: { id: p.id, key: p.key, description: p.description }
    });
  }
  for (const role of tables.Role) {
    const { nameAr, nameEn, description, isSystem } = role;
    await tx.role.upsert({
      where: { key: role.key },
      update: { nameAr, nameEn, description, isSystem, version: { increment: 1 } },
      create: { id: role.id, key: role.key, nameAr, nameEn, description, isSystem }
    });
  }
  const roleIds = tables.Role.map((r) => r.id);
  await tx.rolePermission.deleteMany({ where: { roleId: { in: roleIds } } });
  await insert(tx, "RolePermission", tables.RolePermission);
  // Old sessions must not silently acquire new grants.
  await tx.staffSession.updateMany({
    where: { staff: { roleId: { in: roleIds } }, revokedAt: null },
    data: { revokedAt: new Date() }
  });
  await tx.staffUser.updateMany({
    where: { roleId: { in: roleIds } },
    data: { sessionVersion: { increment: 1 }, version: { increment: 1 } }
  });
}

export async function replace(tx, prepared, receipt) {
  const { tables, metrics, submissions, leads } = prepared;
  for (const name of [...authored].reverse()) {
    await tx.$executeRaw(Prisma.sql`DELETE FROM ${namedTable(name)}`);
  }
  for (const name of authored) await insert(tx, name, tables[name]);
  await refreshAccess(tx, tables);
  await insert(tx, "AppDownloadQrMetric", metrics);
  if (submissions.length) {
    const count =
      await tx.$executeRaw`UPDATE "FormSubmission" s SET "requestTypeId"=r."requestTypeId",
    "pricingPlanId"=r."pricingPlanId" FROM jsonb_populate_recordset(NULL::"FormSubmission",${JSON.stringify(submissions)}::jsonb) r WHERE s.id=r.id`;
    check(count === submissions.length, "remap-submissions");
  }
  if (leads.length) {
    const count = await tx.$executeRaw`UPDATE "PopupLeadSubmission" s SET "pageId"=r."pageId",
    "popupCampaignId"=r."popupCampaignId" FROM jsonb_populate_recordset(NULL::"PopupLeadSubmission",${JSON.stringify(leads)}::jsonb) r WHERE s.id=r.id`;
    check(count === leads.length, "remap-leads");
  }
  await tx.$executeRaw`SET CONSTRAINTS ALL IMMEDIATE`;
  await tx.auditLog.create({
    data: {
      id: randomUUID(),
      action: marker,
      entityType: "ContentRelease",
      entityId: receipt.manifestSha256,
      metadata: receipt
    }
  });
}
