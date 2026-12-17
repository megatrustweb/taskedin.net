import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const schema = readFileSync(new URL("./schema.prisma", import.meta.url), "utf8");
const migration = readFileSync(
  new URL("./migrations/20260929190000_popup_lead_submissions/migration.sql", import.meta.url),
  "utf8"
);

describe("PopupLeadSubmission persistence contract", () => {
  it("defines the complete durable lead and snapshot fields", () => {
    expect(schema).toMatch(
      /model PopupLeadSubmission\s*{[\s\S]*?id\s+String\s+@id @default\(uuid\(\)\)/
    );
    for (const [name, type] of [
      ["popupCampaignId", "String\\?"],
      ["pageId", "String\\?"],
      ["campaignNameAr", "String"],
      ["campaignNameEn", "String"],
      ["campaignPublicRevision", "Int"],
      ["pagePath", "String"],
      ["language", "Language"],
      ["firstName", "String"],
      ["lastName", "String"],
      ["phone", "String"],
      ["email", "String"],
      ["companyName", "String"],
      ["role", "String"]
    ]) {
      expect(schema).toMatch(new RegExp(`\\n\\s*${name}\\s+${type}(?:\\s|\\n)`));
    }
    expect(schema).toMatch(/status\s+RequestStatus\s+@default\(NEW\)/);
    expect(schema).toMatch(/idempotencyKey\s+String\s+@unique/);
    expect(schema).toMatch(/version\s+Int\s+@default\(1\)/);
    expect(schema).toMatch(/createdAt\s+DateTime\s+@default\(now\(\)\)/);
    expect(schema).toMatch(/updatedAt\s+DateTime\s+@updatedAt/);
  });

  it("keeps leads when their source campaign or Page is deleted", () => {
    expect(schema).toMatch(
      /popupCampaign\s+PopupCampaign\?\s+@relation\(fields: \[popupCampaignId\], references: \[id\], onDelete: SetNull\)/
    );
    expect(schema).toMatch(
      /page\s+Page\?\s+@relation\(fields: \[pageId\], references: \[id\], onDelete: SetNull\)/
    );
    expect(schema).toMatch(/leadSubmissions\s+PopupLeadSubmission\[\]/);
    expect(schema).toMatch(/popupLeadSubmissions\s+PopupLeadSubmission\[\]/);
    expect(migration).toMatch(
      /FOREIGN KEY \("popupCampaignId"\) REFERENCES "PopupCampaign"\("id"\) ON DELETE SET NULL/
    );
    expect(migration).toMatch(
      /FOREIGN KEY \("pageId"\) REFERENCES "Page"\("id"\) ON DELETE SET NULL/
    );
  });

  it("creates the unique idempotency key and operational indexes", () => {
    for (const index of [
      "@@index([status, createdAt])",
      "@@index([popupCampaignId, createdAt])",
      "@@index([pageId])",
      "@@index([email])",
      "@@index([lastName, firstName])",
      "@@index([updatedAt])"
    ]) {
      expect(schema).toContain(index);
    }
    expect(migration).toContain(
      'CREATE UNIQUE INDEX "PopupLeadSubmission_idempotencyKey_key" ON "PopupLeadSubmission"("idempotencyKey")'
    );
    for (const suffix of [
      "status_createdAt_idx",
      "popupCampaignId_createdAt_idx",
      "pageId_idx",
      "email_idx",
      "lastName_firstName_idx",
      "updatedAt_idx"
    ]) {
      expect(migration).toContain(`"PopupLeadSubmission_${suffix}"`);
    }
  });

  it("enforces positive versions and the approved visitor-field bounds", () => {
    for (const constraint of [
      "PopupLeadSubmission_campaignPublicRevision_positive",
      "PopupLeadSubmission_version_positive",
      "PopupLeadSubmission_firstName_length",
      "PopupLeadSubmission_lastName_length",
      "PopupLeadSubmission_phone_format",
      "PopupLeadSubmission_email_length",
      "PopupLeadSubmission_companyName_length",
      "PopupLeadSubmission_role_length"
    ]) {
      expect(migration).toContain(`CONSTRAINT "${constraint}"`);
    }
    expect(migration).toMatch(/char_length\(btrim\("firstName"\)\) BETWEEN 2 AND 80/);
    expect(migration).toMatch(/char_length\(btrim\("lastName"\)\) BETWEEN 2 AND 80/);
    expect(migration).toMatch(/char_length\(btrim\("email"\)\) <= 220/);
    expect(migration).toMatch(/char_length\(btrim\("companyName"\)\) BETWEEN 2 AND 160/);
    expect(migration).toMatch(/char_length\(btrim\("role"\)\) BETWEEN 2 AND 160/);
  });

  it("is a forward-only additive migration", () => {
    expect(migration).toContain('CREATE TABLE "PopupLeadSubmission"');
    expect(migration).not.toMatch(/\bUPDATE\s+"/);
    expect(migration).not.toMatch(/\bDELETE\s+FROM\s+"/);
    expect(migration).not.toContain('ALTER TABLE "PopupCampaign"');
    expect(migration).not.toContain('ALTER TABLE "Page"');
    expect(migration).not.toContain('ALTER TABLE "FormSubmission"');
  });
});
