import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const schema = readFileSync(new URL("./schema.prisma", import.meta.url), "utf8");
const migration = readFileSync(
  new URL("./migrations/20260928090000_app_download_qr_metrics/migration.sql", import.meta.url),
  "utf8"
);

describe("AppDownloadQrMetric persistence contract", () => {
  it("defines one aggregate metric row per PageWidget with safe defaults", () => {
    expect(schema).toMatch(/model AppDownloadQrMetric\s*{[\s\S]*?pageWidgetId\s+String\s+@unique/);
    expect(schema).toMatch(/totalScans\s+Int\s+@default\(0\)/);
    expect(schema).toMatch(/iosScans\s+Int\s+@default\(0\)/);
    expect(schema).toMatch(/androidScans\s+Int\s+@default\(0\)/);
    expect(schema).toMatch(/otherScans\s+Int\s+@default\(0\)/);
    expect(schema).toMatch(/lastScannedAt\s+DateTime\?/);
    expect(schema).toMatch(/pageWidget\s+PageWidget\s+@relation\([^\n]*onDelete: Cascade\)/);
    expect(schema).toMatch(/appDownloadQrMetric\s+AppDownloadQrMetric\?/);
  });

  it("creates the unique cascading database relation", () => {
    expect(migration).toContain('CREATE TABLE "AppDownloadQrMetric"');
    expect(migration).toMatch(/"totalScans" INTEGER NOT NULL DEFAULT 0/);
    expect(migration).toMatch(/"iosScans" INTEGER NOT NULL DEFAULT 0/);
    expect(migration).toMatch(/"androidScans" INTEGER NOT NULL DEFAULT 0/);
    expect(migration).toMatch(/"otherScans" INTEGER NOT NULL DEFAULT 0/);
    expect(migration).toMatch(/"lastScannedAt" TIMESTAMP\(3\)/);
    expect(migration).toContain(
      'CREATE UNIQUE INDEX "AppDownloadQrMetric_pageWidgetId_key" ON "AppDownloadQrMetric"("pageWidgetId")'
    );
    expect(migration).toMatch(
      /FOREIGN KEY \("pageWidgetId"\) REFERENCES "PageWidget"\("id"\) ON DELETE CASCADE/
    );
  });
});
