import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const schema = readFileSync(new URL("./schema.prisma", import.meta.url), "utf8");
const migration = readFileSync(
  new URL("./migrations/20260928140000_popup_campaigns/migration.sql", import.meta.url),
  "utf8"
);
const compatibilityMigration = readFileSync(
  new URL(
    "./migrations/20260929083000_popup_activation_compat_guard/migration.sql",
    import.meta.url
  ),
  "utf8"
);
const singleActiveMigration = readFileSync(
  new URL(
    "./migrations/20260929090000_single_active_popup_campaign/migration.sql",
    import.meta.url
  ),
  "utf8"
);
const pageScopeMigration = readFileSync(
  new URL(
    "./migrations/20260929150000_popup_variants_page_scope_guard/migration.sql",
    import.meta.url
  ),
  "utf8"
);

describe("PopupCampaign persistence contract", () => {
  it("retires only overlap guards and adds independent, versioned type defaults", () => {
    const sql = readFileSync(
      new URL(
        "./migrations/20261216000100_popup_events_and_defaults/migration.sql",
        import.meta.url
      ),
      "utf8"
    );
    expect(sql).toContain(
      'DROP TRIGGER IF EXISTS "PopupCampaign_active_scope_guard" ON "PopupCampaign"'
    );
    expect(sql).toContain(
      'DROP TRIGGER IF EXISTS "PopupCampaignTargetPage_active_scope_guard" ON "PopupCampaignTargetPage"'
    );
    expect(sql).toContain('DROP FUNCTION IF EXISTS "taskedin_assert_popup_active_scope"()');
    expect(sql).not.toMatch(/\b(?:UPDATE|DELETE|TRUNCATE|CASCADE)\b/i);
    expect(sql).toContain('CREATE TABLE "PopupTypeDefaults"');
    expect(schema).toMatch(
      /model PopupTypeDefaults\s*\{\s*kind\s+PopupCampaignKind\s+@id[\s\S]*?version\s+Int\s+@default\(1\)/
    );
  });
  it("defines bounded campaign state, public revision, media, and ownership fields", () => {
    expect(schema).toMatch(/enum PopupCampaignStatus\s*{\s*DRAFT\s*ACTIVE\s*ARCHIVED\s*}/);
    expect(schema).toMatch(/enum PopupCampaignKind\s*{\s*OFFER\s*CONTACT_FORM\s*}/);
    expect(schema).toMatch(/enum PopupTargetMode\s*{\s*ALL_PAGES\s*SELECTED_PAGES\s*}/);
    expect(schema).toMatch(
      /model PopupCampaign\s*{[\s\S]*?status\s+PopupCampaignStatus\s+@default\(DRAFT\)/
    );
    expect(schema).toMatch(/targetMode\s+PopupTargetMode\s+@default\(ALL_PAGES\)/);
    expect(schema).toMatch(/kind\s+PopupCampaignKind\s+@default\(OFFER\)/);
    expect(schema).toMatch(/priority\s+Int\s+@default\(0\)/);
    expect(schema).toMatch(/delayMs\s+Int\s+@default\(3000\)/);
    expect(schema).toMatch(/contentAr\s+Json/);
    expect(schema).toMatch(/contentEn\s+Json/);
    expect(schema).toMatch(/config\s+Json/);
    expect(schema).toMatch(/publicRevision\s+Int\s+@default\(1\)/);
    expect(schema).toMatch(/version\s+Int\s+@default\(1\)/);
    expect(schema).toMatch(/activatedAt\s+DateTime\?/);
  });

  it("defines named SetNull staff and media relations", () => {
    for (const relation of [
      "PopupCampaignSharedMedia",
      "PopupCampaignArabicMedia",
      "PopupCampaignEnglishMedia",
      "PopupCampaignCreatedBy",
      "PopupCampaignUpdatedBy"
    ]) {
      expect(schema).toMatch(new RegExp(`@relation\\("${relation}"[^\\n]*onDelete: SetNull\\)`));
    }
    expect(schema).toMatch(
      /sharedPopupCampaigns\s+PopupCampaign\[\]\s+@relation\("PopupCampaignSharedMedia"\)/
    );
    expect(schema).toMatch(/targetedByPopupCampaigns\s+PopupCampaignTargetPage\[\]/);
  });

  it("defines a cascading composite target relation", () => {
    expect(schema).toMatch(
      /model PopupCampaignTargetPage\s*{[\s\S]*?@@id\(\[popupCampaignId, pageId\]\)/
    );
    expect(schema).toMatch(/popupCampaign\s+PopupCampaign\s+@relation\([^\n]*onDelete: Cascade\)/);
    expect(schema).toMatch(/page\s+Page\s+@relation\([^\n]*onDelete: Cascade\)/);
    expect(schema).toMatch(/@@index\(\[pageId\]\)/);
  });

  it("creates resolver, targeting, media, and update indexes", () => {
    for (const index of [
      "@@index([status, priority, updatedAt])",
      "@@index([targetMode])",
      "@@index([sharedMediaId])",
      "@@index([mediaIdAr])",
      "@@index([mediaIdEn])",
      "@@index([updatedAt])"
    ]) {
      expect(schema).toContain(index);
    }
  });

  it("creates matching PostgreSQL enums, tables, defaults, indexes, and foreign keys", () => {
    expect(migration).toContain('CREATE TYPE "PopupCampaignStatus" AS ENUM');
    expect(migration).toContain('CREATE TYPE "PopupTargetMode" AS ENUM');
    expect(migration).toContain('CREATE TABLE "PopupCampaign"');
    expect(migration).toContain('CREATE TABLE "PopupCampaignTargetPage"');
    expect(migration).toMatch(/"status" "PopupCampaignStatus" NOT NULL DEFAULT 'DRAFT'/);
    expect(migration).toMatch(/"targetMode" "PopupTargetMode" NOT NULL DEFAULT 'ALL_PAGES'/);
    expect(migration).toMatch(/"delayMs" INTEGER NOT NULL DEFAULT 3000/);
    expect(migration).toMatch(/"publicRevision" INTEGER NOT NULL DEFAULT 1/);
    expect(migration).toMatch(
      /CONSTRAINT "PopupCampaignTargetPage_pkey" PRIMARY KEY \("popupCampaignId", "pageId"\)/
    );
    expect(migration).not.toContain(
      'CREATE UNIQUE INDEX "PopupCampaignTargetPage_popupCampaignId_pageId_key"'
    );
    expect(migration).toMatch(
      /FOREIGN KEY \("popupCampaignId"\) REFERENCES "PopupCampaign"\("id"\) ON DELETE CASCADE/
    );
    expect(migration).toMatch(
      /FOREIGN KEY \("pageId"\) REFERENCES "Page"\("id"\) ON DELETE CASCADE/
    );
    expect(
      (migration.match(/REFERENCES "MediaFile"\("id"\) ON DELETE SET NULL/g) ?? []).length
    ).toBe(3);
    expect(
      (migration.match(/REFERENCES "StaffUser"\("id"\) ON DELETE SET NULL/g) ?? []).length
    ).toBe(2);
  });

  it("enforces one active campaign while remaining compatible with old activation writers", () => {
    expect(compatibilityMigration).toContain("pg_advisory_xact_lock(918274611)");
    expect(compatibilityMigration).toContain('CREATE TRIGGER "PopupCampaign_single_active_guard"');
    expect(compatibilityMigration).toContain('UPDATE "PopupCampaign"');
    expect(compatibilityMigration).toContain("\"status\" = 'DRAFT'");
    expect(singleActiveMigration).toContain(
      'CREATE UNIQUE INDEX "PopupCampaign_single_active_idx"'
    );
    expect(singleActiveMigration).toContain("WHERE \"status\" = 'ACTIVE'");
  });

  it("replaces the global guard with a deferred active Page-scope constraint", () => {
    expect(pageScopeMigration).toContain('CREATE TYPE "PopupCampaignKind" AS ENUM');
    expect(pageScopeMigration).toMatch(
      /ADD COLUMN\s+"kind"\s+"PopupCampaignKind" NOT NULL DEFAULT 'OFFER'/
    );
    expect(pageScopeMigration).toContain(
      'DROP TRIGGER IF EXISTS "PopupCampaign_single_active_guard" ON "PopupCampaign"'
    );
    expect(pageScopeMigration).toContain(
      'DROP FUNCTION IF EXISTS "taskedin_enforce_single_active_popup"()'
    );
    expect(pageScopeMigration).toContain('DROP INDEX IF EXISTS "PopupCampaign_single_active_idx"');
    expect(pageScopeMigration).toContain(
      'CREATE OR REPLACE FUNCTION "taskedin_assert_popup_active_scope"()'
    );
    expect(pageScopeMigration).toContain("pg_advisory_xact_lock(918274611)");
    expect(pageScopeMigration).toMatch(
      /CREATE CONSTRAINT TRIGGER "PopupCampaign_active_scope_guard"[\s\S]*?AFTER INSERT OR UPDATE OF "status", "targetMode"[\s\S]*?DEFERRABLE INITIALLY DEFERRED/
    );
    expect(pageScopeMigration).toMatch(
      /CREATE CONSTRAINT TRIGGER "PopupCampaignTargetPage_active_scope_guard"[\s\S]*?AFTER INSERT OR UPDATE OR DELETE[\s\S]*?DEFERRABLE INITIALLY DEFERRED/
    );
    expect(pageScopeMigration).toContain('"left"."id" < "right"."id"');
    expect(pageScopeMigration).toMatch(
      /"left"\."status" = 'ACTIVE'[\s\S]*?"right"\."status" = 'ACTIVE'/
    );
    expect(pageScopeMigration).toMatch(
      /"left"\."targetMode" = 'ALL_PAGES'[\s\S]*?"right"\."targetMode" = 'ALL_PAGES'/
    );
    expect(pageScopeMigration).toMatch(
      /EXISTS\s*\([\s\S]*?"PopupCampaignTargetPage" AS "leftTarget"[\s\S]*?"PopupCampaignTargetPage" AS "rightTarget"[\s\S]*?"leftTarget"\."pageId" = "rightTarget"\."pageId"/
    );
    expect(pageScopeMigration).toContain("CONSTRAINT = 'PopupCampaign_active_scope_exclusion'");
    expect(pageScopeMigration).not.toContain('INSERT INTO "PopupCampaign"');
    expect(pageScopeMigration).not.toContain('DELETE FROM "PopupCampaign"');
  });
});
