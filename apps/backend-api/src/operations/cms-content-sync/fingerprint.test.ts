import { describe, expect, it, vi } from "vitest";

import {
  buildMigrationFingerprint,
  buildSemanticFingerprintReportFromSnapshot
} from "./fingerprint.js";
import type { ContentSyncSnapshot } from "./prisma-snapshot.js";

const snapshot = (prefix: string, title = "Hello"): ContentSyncSnapshot => ({
  widgetDefinitions: [
    {
      id: `${prefix}-widget`,
      key: "hero",
      nameEn: "Hero",
      createdAt: new Date("2026-01-01T00:00:00Z"),
      updatedAt: new Date("2026-01-02T00:00:00Z")
    }
  ],
  blockDefinitions: [
    {
      id: `${prefix}-block`,
      key: "home.hero.v1",
      widgetDefinitionId: `${prefix}-widget`,
      defaultContentAr: { title: "مرحبا" },
      defaultContentEn: { title },
      version: prefix === "local" ? 2 : 99,
      createdById: `${prefix}-staff`
    }
  ],
  templates: [],
  templateSections: [],
  pages: [],
  pageWidgets: [],
  popupCampaigns: [],
  mediaFiles: [],
  externalLinks: [],
  faqCategories: [],
  faqItems: [],
  onboardingCategories: [],
  onboardingVideos: [],
  features: [],
  featureCategories: [],
  blogCategories: [],
  blogTags: [],
  blogPosts: [],
  pricingPlans: [],
  pricingModules: [],
  pricingRows: []
});

describe("normalized CMS semantic fingerprints", () => {
  it("matches across environment IDs, actors, timestamps, and versions", () => {
    const local = buildSemanticFingerprintReportFromSnapshot(snapshot("local"));
    const staging = buildSemanticFingerprintReportFromSnapshot(snapshot("staging"));
    expect(local.overallSha256).toBe(staging.overallSha256);
    expect(local.entities.block!.sha256).toBe(staging.entities.block!.sha256);
    expect(local.entities.block!.count).toBe(1);
  });

  it("changes for publishable content and supports exact package selection", () => {
    const base = buildSemanticFingerprintReportFromSnapshot(snapshot("local"), {
      naturalKeys: ["block:home.hero.v1"]
    });
    const changed = buildSemanticFingerprintReportFromSnapshot(snapshot("local", "Changed"), {
      naturalKeys: ["block:home.hero.v1"]
    });
    expect(base.overallSha256).not.toBe(changed.overallSha256);
    expect(base.totalSelected).toBe(1);
    expect(base.totalExcluded).toBe(1);
    expect(base.entities.widget).toBeUndefined();
  });
});

describe("migration compatibility fingerprints", () => {
  const prismaWith = (checksum: string, schemaDefinition = "id uuid NOT NULL") => ({
    $queryRawUnsafe: vi.fn(async (query: string) => {
      if (query.includes("WITH schema_objects")) {
        return [
          {
            kind: "column",
            identity: "public.Page.id",
            definition: schemaDefinition
          }
        ];
      }
      if (query.includes('"checksum"')) {
        return [{ migration_name: "20260101000000_init", checksum }];
      }
      return [{ migration_name: "20260101000000_init" }];
    })
  });

  it("ignores historical migration checksum drift when names and live schema match", async () => {
    const first = await buildMigrationFingerprint(prismaWith("old-checksum") as never);
    const second = await buildMigrationFingerprint(prismaWith("rewritten-checksum") as never);
    expect(first).toBe(second);
  });

  it("changes when the live PostgreSQL schema changes", async () => {
    const first = await buildMigrationFingerprint(
      prismaWith("same-checksum", "id uuid NOT NULL") as never
    );
    const second = await buildMigrationFingerprint(
      prismaWith("same-checksum", "id text NOT NULL") as never
    );
    expect(first).not.toBe(second);
  });
});
