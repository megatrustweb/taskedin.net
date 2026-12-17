import { describe, expect, it } from "vitest";

import type { ContentPackageV1, ContentSyncRecordsV1, NaturalKey } from "./contracts.js";
import { validatePackageSections } from "./section-validation.js";

const pkg = (records: ContentSyncRecordsV1): ContentPackageV1 => ({
  manifest: {
    formatVersion: 1,
    sourceMigrationFingerprint: "migration",
    sourceCommit: "commit",
    createdAt: "2026-10-01T00:00:00.000Z",
    selectedNaturalKeys: Object.values(records).flatMap(
      (rows) => rows?.map(({ naturalKey }) => naturalKey) ?? []
    ),
    exclusions: [],
    counts: {},
    memberSha256: {}
  },
  records,
  references: [],
  media: new Map(),
  archiveSha256: "archive"
});

const baseRecords = (): ContentSyncRecordsV1 => ({
  widget: [
    { naturalKey: "widget:rich_text", sourceId: "widget-source", data: { key: "rich_text" } }
  ],
  block: [
    {
      naturalKey: "block:content.rich_text.v1",
      sourceId: "block-source",
      data: {
        key: "content.rich_text.v1",
        widgetDefinitionId: "__TASKEDIN_REF_V1__:widget:rich_text",
        defaultContentAr: { title: "عربي" },
        defaultContentEn: { title: "English" },
        defaultConfig: null,
        status: "ACTIVE"
      }
    }
  ],
  "page-widget": [
    {
      naturalKey: "page-widget:page:HOME:home:0",
      sourceId: "page-widget-source",
      data: {
        pageId: "__TASKEDIN_REF_V1__:page:HOME:home",
        blockDefinitionId: "__TASKEDIN_REF_V1__:block:content.rich_text.v1",
        widgetDefinitionId: "__TASKEDIN_REF_V1__:widget:rich_text",
        contentAr: { title: "عربي" },
        contentEn: { title: "English" },
        config: null,
        status: "ACTIVE",
        ordering: 0
      }
    }
  ]
});

describe("current section contract validation", () => {
  it("accepts valid current Block defaults and Page composition", () => {
    expect(() => validatePackageSections(pkg(baseRecords()))).not.toThrow();
  });

  it("rejects the retired features-wheel V3 identity", () => {
    const records = baseRecords();
    records.block = [
      {
        ...records.block![0]!,
        naturalKey: "block:home.cards_grid.featuresWheelV3" as NaturalKey,
        data: { ...records.block![0]!.data, key: "home.cards_grid.featuresWheelV3" }
      }
    ];
    expect(() => validatePackageSections(pkg(records))).toThrow(/retired/iu);
  });

  it("rejects invalid current presentation configuration", () => {
    const records = baseRecords();
    records.block![0]!.data.defaultConfig = {
      presentation: { widgetKey: "hero", preset: "homeHeroV2", version: 1 }
    };
    expect(() => validatePackageSections(pkg(records))).toThrow();
  });

  it("rejects malformed custom code", () => {
    const records = baseRecords();
    records.widget = [
      {
        ...records.widget![0]!,
        naturalKey: "widget:custom_code",
        data: { key: "custom_code" }
      }
    ];
    records.block = [
      {
        ...records.block![0]!,
        naturalKey: "block:global.custom_code.sandboxed",
        data: {
          ...records.block![0]!.data,
          key: "global.custom_code.sandboxed",
          widgetDefinitionId: "__TASKEDIN_REF_V1__:widget:custom_code",
          defaultContentAr: { version: 1, html: "<script>bad()</script>", frameTitle: "" },
          defaultContentEn: { version: 1, html: "", frameTitle: "" },
          defaultConfig: {
            version: 1,
            css: "",
            javascript: "",
            frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
          }
        }
      }
    ];
    expect(() => validatePackageSections(pkg(records))).toThrow(/invalid|unsafe/u);
  });

  it("rejects more than three active custom-code sections per owner", () => {
    const records = baseRecords();
    records.widget = [
      {
        ...records.widget![0]!,
        naturalKey: "widget:custom_code",
        data: { key: "custom_code" }
      }
    ];
    records.block = [
      {
        ...records.block![0]!,
        naturalKey: "block:global.custom_code.sandboxed",
        data: {
          ...records.block![0]!.data,
          key: "global.custom_code.sandboxed",
          widgetDefinitionId: "__TASKEDIN_REF_V1__:widget:custom_code",
          defaultContentAr: { version: 1, html: "", frameTitle: "" },
          defaultContentEn: { version: 1, html: "", frameTitle: "" },
          defaultConfig: {
            version: 1,
            css: "",
            javascript: "",
            frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 }
          }
        }
      }
    ];
    records["page-widget"] = Array.from({ length: 4 }, (_, ordering) => ({
      naturalKey: `page-widget:page:HOME:home:${ordering}` as NaturalKey,
      sourceId: `custom-${ordering}`,
      data: {
        pageId: "__TASKEDIN_REF_V1__:page:HOME:home",
        blockDefinitionId: "__TASKEDIN_REF_V1__:block:global.custom_code.sandboxed",
        widgetDefinitionId: "__TASKEDIN_REF_V1__:widget:custom_code",
        contentAr: { version: 1, html: "", frameTitle: "" },
        contentEn: { version: 1, html: "", frameTitle: "" },
        config: records.block![0]!.data.defaultConfig,
        status: "ACTIVE",
        ordering
      }
    }));
    expect(() => validatePackageSections(pkg(records))).toThrow(/at most 3/u);
  });
});
