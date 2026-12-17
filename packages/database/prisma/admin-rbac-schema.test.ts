import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const schema = readFileSync(new URL("./schema.prisma", import.meta.url), "utf8");
const migration = readFileSync(
  new URL("./migrations/20261001000000_admin_rbac_single_role/migration.sql", import.meta.url),
  "utf8"
);
const systemRoleBootstrapMigration = readFileSync(
  new URL("./migrations/20260930235900_admin_rbac_system_roles/migration.sql", import.meta.url),
  "utf8"
);

describe("Administration RBAC persistence contract", () => {
  it("bootstraps required system roles idempotently before the single-role migration", () => {
    expect(systemRoleBootstrapMigration).toContain("'super_admin'");
    expect(systemRoleBootstrapMigration).toContain("'content_editor'");
    expect(systemRoleBootstrapMigration).toContain('ON CONFLICT ("key") DO NOTHING');
    expect(systemRoleBootstrapMigration).not.toMatch(/\b(?:DELETE|UPDATE|TRUNCATE)\b/u);
    expect(
      "20260930235900_admin_rbac_system_roles".localeCompare(
        "20261001000000_admin_rbac_single_role"
      )
    ).toBeLessThan(0);
  });

  it("enforces one direct versioned role and the archived lifecycle", () => {
    expect(schema).toMatch(/enum StaffStatus\s*{[\s\S]*?ACTIVE[\s\S]*?DISABLED[\s\S]*?ARCHIVED/);
    expect(schema).toMatch(/model StaffUser\s*{[\s\S]*?roleId\s+String/);
    expect(schema).toMatch(
      /role\s+Role\s+@relation\(fields: \[roleId\], references: \[id\], onDelete: Restrict\)/
    );
    expect(schema).toMatch(/model StaffUser\s*{[\s\S]*?version\s+Int\s+@default\(1\)/);
    expect(schema).toMatch(/model StaffUser\s*{[\s\S]*?sessionVersion\s+Int\s+@default\(1\)/);
    expect(schema).toMatch(/model Role\s*{[\s\S]*?isSystem\s+Boolean\s+@default\(false\)/);
    expect(schema).toMatch(/model Role\s*{[\s\S]*?version\s+Int\s+@default\(1\)/);
    expect(schema).not.toMatch(/model StaffRole\s*{/);
    expect(schema).toContain("@@index([status, roleId])");
    expect(schema).toContain("@@index([roleId, createdAt])");
  });

  it("fails safely before normalizing conflicting staff emails or role names", () => {
    expect(migration).toContain("admin_rbac_email_normalization_conflict");
    expect(migration).toMatch(/GROUP BY lower\(btrim\("email"\)\)[\s\S]*HAVING COUNT\(\*\) > 1/);
    expect(migration).toContain("admin_rbac_role_name_en_normalization_conflict");
    expect(migration).toContain("admin_rbac_role_name_ar_normalization_conflict");
    expect(migration).toMatch(/UPDATE "StaffUser"[\s\S]*SET "email" = lower\(btrim\("email"\)\)/);
    expect(migration).toContain('CREATE UNIQUE INDEX "Role_nameEn_normalized_key"');
    expect(migration).toContain('CREATE UNIQUE INDEX "Role_nameAr_normalized_key"');
  });

  it("backfills one role deterministically and disables zero-role staff", () => {
    expect(migration).toContain('ADD COLUMN "roleId" TEXT');
    expect(migration).toMatch(
      /ROW_NUMBER\(\) OVER \([\s\S]*CASE WHEN "Role"\."key" = 'super_admin' THEN 0 ELSE 1 END/
    );
    expect(migration).toMatch(/"StaffRole"\."createdAt" ASC[\s\S]*"StaffRole"\."roleId" ASC/);
    expect(migration).toMatch(
      /UPDATE "StaffUser"[\s\S]*SET "roleId" = "rankedAssignments"\."roleId"/
    );
    expect(migration).toMatch(
      /SET[\s\S]*"roleId" = "contentEditor"\."id"[\s\S]*"status" = 'DISABLED'/
    );
    expect(migration).toContain('ALTER COLUMN "roleId" SET NOT NULL');
    expect(migration).toContain('DROP TABLE "StaffRole"');
    expect(migration).toContain(
      'FOREIGN KEY ("roleId") REFERENCES "Role"("id") ON DELETE RESTRICT'
    );
  });

  it("adds optimistic guards and operational indexes", () => {
    expect(migration).toContain("ADD VALUE IF NOT EXISTS 'ARCHIVED'");
    expect(migration).toContain('ADD COLUMN "version" INTEGER NOT NULL DEFAULT 1');
    expect(migration).toContain('ADD COLUMN "sessionVersion" INTEGER NOT NULL DEFAULT 1');
    expect(migration).toContain('ADD COLUMN "isSystem" BOOLEAN NOT NULL DEFAULT false');
    expect(migration).toContain('CREATE INDEX "StaffUser_status_roleId_idx"');
    expect(migration).toContain('CREATE INDEX "StaffUser_roleId_createdAt_idx"');
  });
});
