import { describe, expect, it, vi } from "vitest";

import {
  CUSTOM_CODE_BLOCK_KEY,
  CUSTOM_CODE_RENDERER_KEY,
  defaultCustomCodeConfig,
  defaultCustomCodeLocalizedContent
} from "../../../../shared-types-validation/src/custom-code.ts";
import {
  publicFeatureDetailContentSchemaByPreset,
  publicFeatureDetailSettingsSchemaByPreset,
  type PublicFeatureDetailPreset
} from "../../../../shared-types-validation/src/public-feature-detail.ts";
import { publicWidgetPresentationSchema } from "../../../../shared-types-validation/src/public-widget-presentation.ts";
import { blockCatalog } from "./block-catalog.ts";
import {
  collectBlockSeedSources,
  customCodeBlockSeedSource,
  initialBlockSeedSources,
  loadBlockSeedSources,
  syncBlockCatalog,
  syncCompositionLineage,
  syncTemplateCatalog,
  type BlockSeedSources
} from "./composition-seed.ts";
import { templateCatalog } from "./templates.ts";

describe("block catalogue synchronization", () => {
  it("keeps Contact as the source of Form Link Hero defaults even when FAQ sorts first", () => {
    const widget = {
      contentAr: { title: "تواصل" },
      contentEn: { title: "Contact" },
      config: { presentation: { preset: "contactHero" } },
      widgetDefinition: { key: "inner_hero" }
    };
    const sources = collectBlockSeedSources([
      { ...widget, page: { purpose: "FAQ" }, contentEn: { title: "FAQs" } },
      { ...widget, page: { purpose: "CONTACT" } }
    ]);
    expect([...sources.keys()]).toEqual(["contact.inner_hero.contactHero"]);
    expect(sources.get("contact.inner_hero.contactHero")?.contentEn).toEqual(widget.contentEn);
  });

  it("makes the static custom-code source available before and after Page source loading", async () => {
    const initial = initialBlockSeedSources();
    const prisma = {
      pageWidget: {
        findMany: vi.fn().mockResolvedValue([
          {
            contentAr: { title: "واجهة" },
            contentEn: { title: "Hero" },
            config: { presentation: { preset: "homeHeroV2" } },
            page: { purpose: "HOME" },
            widgetDefinition: { key: "hero" }
          }
        ])
      }
    };
    const loaded = await loadBlockSeedSources(prisma as never);

    expect(customCodeBlockSeedSource).toMatchObject({
      contentAr: { html: expect.stringContaining("محضر الاجتماع") },
      contentEn: { html: expect.stringContaining("meeting notes") },
      config: {
        css: expect.stringContaining("@media"),
        javascript: expect.stringContaining("addEventListener"),
        javascriptEnabled: false
      }
    });
    for (const source of [
      customCodeBlockSeedSource.contentAr,
      customCodeBlockSeedSource.contentEn
    ]) {
      const html = String((source as { html: string }).html);
      expect(html.match(/<section\b/g)).toHaveLength(7);
      expect(html.match(/<h1>/g)).toHaveLength(1);
      expect(html).not.toMatch(/https?:|<script|<style|<iframe|<form|<svg/);
      expect(html).toContain("<details open>");
      expect(html.match(/<details class="action">/g)).toHaveLength(2);
      expect(html).not.toContain('href="#');
    }
    expect(customCodeBlockSeedSource.config).toMatchObject({
      css: expect.stringContaining("prefers-reduced-motion: no-preference"),
      javascript: expect.stringContaining("aria-pressed")
    });
    expect(customCodeBlockSeedSource.config).toMatchObject({
      css: expect.stringContaining("prefers-color-scheme: dark")
    });
    expect(initial.get(CUSTOM_CODE_BLOCK_KEY)).toEqual(customCodeBlockSeedSource);
    expect(loaded.get(CUSTOM_CODE_BLOCK_KEY)).toEqual(customCodeBlockSeedSource);
    expect(loaded.has("home.hero.homeHeroV2")).toBe(true);
  });

  it("retains a safe catalogue fallback when no Page snapshot exists", async () => {
    const prisma = {
      pageWidget: { findMany: vi.fn().mockResolvedValue([]) }
    };

    const loaded = await loadBlockSeedSources(prisma as never);
    const featureHero = blockCatalog.find(
      (entry) => entry.purpose === "FEATURE_DETAIL" && entry.rendererKey === "feature_detail_hero"
    );
    if (!featureHero) throw new Error("Missing feature-detail Hero catalogue entry.");

    expect(loaded.get(featureHero.key)).toMatchObject({
      contentAr: { title: expect.stringContaining("خطة") },
      contentEn: { title: expect.stringContaining("plan") },
      config: {
        presentation: { widgetKey: "feature_detail_hero", preset: "featureDetailHero" },
        featureDetailLayout: "v1"
      }
    });
  });

  it("creates the global Block from safe defaults and hydrates only when explicitly requested", async () => {
    const upsert = vi.fn().mockResolvedValue({ id: "block-custom-code" });
    const prisma = {
      blockDefinition: { upsert },
      widgetDefinition: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: "renderer-custom-code" })
      }
    };
    const entry = blockCatalog.find((item) => item.key === CUSTOM_CODE_BLOCK_KEY);
    if (!entry) throw new Error("Missing custom-code catalogue entry.");
    const sources = initialBlockSeedSources([entry]);

    await syncBlockCatalog(prisma, sources, [entry]);
    await syncBlockCatalog(prisma, sources, [entry], true);

    expect(upsert.mock.calls[0]?.[0].create).toMatchObject({
      key: CUSTOM_CODE_BLOCK_KEY,
      defaultContentAr: customCodeBlockSeedSource.contentAr,
      defaultContentEn: customCodeBlockSeedSource.contentEn,
      defaultConfig: customCodeBlockSeedSource.config,
      status: "ACTIVE"
    });
    expect(upsert.mock.calls[0]?.[0].update).not.toHaveProperty("defaultContentAr");
    expect(upsert.mock.calls[1]?.[0].update).toMatchObject({
      defaultContentAr: customCodeBlockSeedSource.contentAr,
      defaultContentEn: customCodeBlockSeedSource.contentEn,
      defaultConfig: customCodeBlockSeedSource.config
    });
  });

  it("updates code-owned metadata without overwriting Admin-authored defaults", async () => {
    const upsert = vi.fn().mockResolvedValue({ id: "block-home-hero" });
    const prisma = {
      blockDefinition: { upsert },
      widgetDefinition: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: "renderer-hero" })
      }
    };
    const sources = new Map([
      [
        "home.hero.homeHeroV2",
        {
          contentAr: { title: "محتوى المدير" },
          contentEn: { title: "Admin English" },
          config: { presentation: { preset: "homeHeroV2" } }
        }
      ]
    ]) as BlockSeedSources;

    await syncBlockCatalog(prisma, sources, [
      {
        key: "home.hero.homeHeroV2",
        purpose: "HOME",
        rendererKey: "hero",
        preset: "homeHeroV2",
        nameAr: "واجهة الرئيسية — عرض الجهاز",
        nameEn: "Home Hero — Device Showcase",
        category: "home",
        styleKey: "homeHeroV2",
        catalogRevision: 2,
        schemaVersion: 1
      }
    ]);

    const payload = upsert.mock.calls[0]?.[0];
    expect(payload.update).toEqual({
      nameAr: "واجهة الرئيسية — عرض الجهاز",
      nameEn: "Home Hero — Device Showcase",
      category: "home",
      styleKey: "homeHeroV2",
      widgetDefinitionId: "renderer-hero",
      catalogRevision: 2,
      schemaVersion: 1
    });
    expect(payload.update).not.toHaveProperty("defaultContentAr");
    expect(payload.update).not.toHaveProperty("defaultContentEn");
    expect(payload.update).not.toHaveProperty("defaultConfig");
  });

  it("creates a missing block with its canonical snapshot defaults", async () => {
    const upsert = vi.fn().mockResolvedValue({ id: "block-home-hero" });
    const prisma = {
      blockDefinition: { upsert },
      widgetDefinition: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: "renderer-hero" })
      }
    };
    const source = {
      contentAr: { title: "العنوان الافتراضي" },
      contentEn: { title: "Default title" },
      config: { presentation: { preset: "homeHeroV2" } }
    };

    await syncBlockCatalog(
      prisma,
      new Map([["home.hero.homeHeroV2", source]]) as BlockSeedSources,
      [
        {
          key: "home.hero.homeHeroV2",
          purpose: "HOME",
          rendererKey: "hero",
          preset: "homeHeroV2",
          nameAr: "واجهة الرئيسية — عرض الجهاز",
          nameEn: "Home Hero — Device Showcase",
          category: "home",
          styleKey: "homeHeroV2",
          catalogRevision: 1,
          schemaVersion: 1
        }
      ]
    );

    expect(upsert.mock.calls[0]?.[0].create).toMatchObject({
      key: "home.hero.homeHeroV2",
      widgetDefinitionId: "renderer-hero",
      defaultContentAr: source.contentAr,
      defaultContentEn: source.contentEn,
      defaultConfig: source.config
    });
  });

  it("fails clearly when a canonical source snapshot is unavailable", async () => {
    const prisma = {
      blockDefinition: { upsert: vi.fn() },
      widgetDefinition: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: "renderer-hero" })
      }
    };

    await expect(
      syncBlockCatalog(prisma, new Map() as BlockSeedSources, [
        {
          key: "home.hero.homeHeroV2",
          purpose: "HOME",
          rendererKey: "hero",
          preset: "homeHeroV2",
          nameAr: "واجهة الرئيسية — عرض الجهاز",
          nameEn: "Home Hero — Device Showcase",
          category: "home",
          styleKey: "homeHeroV2",
          catalogRevision: 1,
          schemaVersion: 1
        }
      ])
    ).rejects.toThrow("Missing canonical source for block home.hero.homeHeroV2");
  });
});

describe("composition lineage synchronization", () => {
  it("keeps directory-specific snapshots out of reused Block defaults", () => {
    const sources = collectBlockSeedSources([
      {
        contentAr: {},
        contentEn: {},
        config: { presentation: { preset: "aboutStory" } },
        page: { purpose: "FEATURES_INDEX" },
        widgetDefinition: { key: "rich_text" }
      },
      {
        contentAr: {},
        contentEn: {},
        config: { presentation: { preset: "storeDownload" } },
        page: { purpose: "FEATURES_INDEX" },
        widgetDefinition: { key: "app_store_links" }
      }
    ]);
    expect(sources.size).toBe(0);
  });
  it("collects the oldest canonical page snapshot for each semantic block", () => {
    const sources = collectBlockSeedSources([
      {
        contentAr: { title: "الأول" },
        contentEn: { title: "First" },
        config: { presentation: { preset: "homeHeroV2" } },
        page: { purpose: "HOME" },
        widgetDefinition: { key: "hero" }
      },
      {
        contentAr: { title: "الثاني" },
        contentEn: { title: "Second" },
        config: { presentation: { preset: "homeHeroV2" } },
        page: { purpose: "HOME" },
        widgetDefinition: { key: "hero" }
      }
    ]);

    expect(sources.get("home.hero.homeHeroV2")).toEqual({
      contentAr: { title: "الأول" },
      contentEn: { title: "First" },
      config: { presentation: { preset: "homeHeroV2" } }
    });
  });

  it("uses the global custom-code Block identity across Page purposes", () => {
    const sources = collectBlockSeedSources([
      {
        contentAr: defaultCustomCodeLocalizedContent("ar"),
        contentEn: defaultCustomCodeLocalizedContent("en"),
        config: defaultCustomCodeConfig(),
        page: { purpose: "STANDARD" },
        widgetDefinition: { key: "custom_code" }
      }
    ]);

    expect(sources.get(CUSTOM_CODE_BLOCK_KEY)).toEqual(customCodeBlockSeedSource);
    expect(sources.has("standard.custom_code.default")).toBe(false);
  });

  it("backfills only unlinked sections and never restores a Custom page to Template mode", async () => {
    const updatePageWidget = vi.fn().mockResolvedValue({});
    const updatePage = vi.fn().mockResolvedValue({});
    const prisma = {
      blockDefinition: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: "block-home-hero" })
      },
      templateSection: {
        findFirst: vi.fn().mockResolvedValue({ id: "template-section-home-hero" })
      },
      pageWidget: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "page-section-unlinked",
            blockDefinitionId: null,
            sourceTemplateId: null,
            sourceTemplateSectionId: null,
            config: { presentation: { preset: "homeHeroV2" } },
            ordering: 0,
            page: { purpose: "HOME", sourceTemplateId: "template-home" },
            widgetDefinition: { key: "hero" }
          },
          {
            id: "page-section-admin",
            blockDefinitionId: "block-admin-added",
            sourceTemplateId: "template-home",
            sourceTemplateSectionId: "template-section-home-hero",
            config: null,
            ordering: 1,
            page: { purpose: "HOME", sourceTemplateId: "template-home" },
            widgetDefinition: { key: "cta_banner" }
          }
        ]),
        update: updatePageWidget
      },
      page: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "page-template-mismatch",
            compositionMode: "TEMPLATE",
            widgets: [
              { blockDefinition: { key: "home.hero.homeHeroV2" } },
              { blockDefinition: { key: "home.cta_banner.default" } }
            ],
            sourceTemplate: {
              sections: [{ blockDefinition: { key: "home.hero.homeHeroV2" } }]
            }
          },
          {
            id: "page-custom-matching",
            compositionMode: "CUSTOM",
            widgets: [{ blockDefinition: { key: "home.hero.homeHeroV2" } }],
            sourceTemplate: {
              sections: [{ blockDefinition: { key: "home.hero.homeHeroV2" } }]
            }
          }
        ]),
        update: updatePage
      }
    };

    await syncCompositionLineage(prisma);

    expect(updatePageWidget).toHaveBeenCalledTimes(1);
    expect(updatePageWidget).toHaveBeenCalledWith({
      where: { id: "page-section-unlinked" },
      data: {
        blockDefinitionId: "block-home-hero",
        sourceTemplateId: "template-home",
        sourceTemplateSectionId: "template-section-home-hero"
      }
    });
    expect(updatePage).toHaveBeenCalledTimes(1);
    expect(updatePage).toHaveBeenCalledWith({
      where: { id: "page-template-mismatch" },
      data: { compositionMode: "CUSTOM" }
    });
  });

  it("backfills an unlinked custom-code section with the global Block", async () => {
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ id: "block-custom-code" });
    const update = vi.fn().mockResolvedValue({});
    const prisma = {
      blockDefinition: { findUniqueOrThrow },
      templateSection: { findFirst: vi.fn().mockResolvedValue(null) },
      pageWidget: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "page-section-custom-code",
            blockDefinitionId: null,
            sourceTemplateId: null,
            sourceTemplateSectionId: null,
            config: defaultCustomCodeConfig(),
            ordering: 0,
            page: { purpose: "STANDARD", sourceTemplateId: "template-blank" },
            widgetDefinition: { key: "custom_code" }
          }
        ]),
        update
      },
      page: { findMany: vi.fn().mockResolvedValue([]), update: vi.fn() }
    };

    await syncCompositionLineage(prisma);

    expect(findUniqueOrThrow).toHaveBeenCalledWith({
      where: { key: CUSTOM_CODE_BLOCK_KEY },
      select: { id: true }
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: "page-section-custom-code" },
      data: {
        blockDefinitionId: "block-custom-code",
        sourceTemplateId: "template-blank",
        sourceTemplateSectionId: null
      }
    });
  });
});

describe("template catalogue synchronization", () => {
  const sources = new Map([
    [
      "home.hero.homeHeroV2",
      {
        contentAr: { title: "واجهة" },
        contentEn: { title: "Hero" },
        config: { presentation: { preset: "homeHeroV2" } }
      }
    ]
  ]) as BlockSeedSources;

  it("offers V1 and a standalone illustrated V2 guide before the related cards and banner", () => {
    const details = templateCatalog.filter((t) => t.purpose === "FEATURE_DETAIL");
    expect(details.map((t) => t.key)).toEqual([
      "feature_detail_template",
      "feature_detail_template_v2"
    ]);
    const order = ["feature_detail_hero", "feature_guide", "feature_listing", "cta_banner"];
    expect(details[1]?.requiredRendererKeys).toEqual(order);
    expect(details[1]?.defaultRendererKeys).toEqual(order);
  });

  it("uses all seven Feature Detail renderers as required defaults", () => {
    const template = templateCatalog.find((entry) => entry.key === "feature_detail_template");
    const expected = [
      "feature_detail_hero",
      "problem_solved",
      "how_it_works",
      "benefits",
      "media_gallery",
      "feature_listing",
      "cta_banner"
    ];
    expect(template?.requiredRendererKeys).toEqual(expected);
    expect(template?.defaultRendererKeys).toEqual(expected);
  });

  it("initializes the Feature Detail template in canonical preset order without a source Page", async () => {
    const expected = [
      ["feature_detail_hero", "featureDetailHero"],
      ["problem_solved", "featureDetailProblem"],
      ["how_it_works", "featureDetailProcess"],
      ["benefits", "featureDetailBenefits"],
      ["media_gallery", "featureDetailMedia"],
      ["feature_listing", "featureDetailRelated"],
      ["cta_banner", "featureDetailCta"]
    ] as const;
    const expectedPresets = Object.fromEntries(expected);
    const createMany = vi.fn();
    const prisma = {
      blockDefinition: {
        findUniqueOrThrow: vi.fn(async ({ where }: { where: { key: string } }) => ({
          id: where.key
        }))
      },
      template: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "template-feature",
            key: "feature_detail_template",
            purpose: "FEATURE_DETAIL",
            revision: 1,
            _count: { sections: 0 },
            sourcePages: []
          }
        ])
      },
      templateSection: { create: vi.fn(), createMany }
    };
    await syncTemplateCatalog(prisma, new Map());

    expect(createMany).toHaveBeenCalledTimes(1);
    const data = createMany.mock.calls[0]?.[0].data;
    expect(data).toEqual(
      expected.map(([widgetKey, preset], ordering) =>
        expect.objectContaining({
          templateId: "template-feature",
          blockDefinitionId: `feature_detail.${widgetKey}.${preset}`,
          ordering,
          status: "ACTIVE",
          isRequired: true
        })
      )
    );
    for (const section of data) {
      const { widgetKey, preset } = publicWidgetPresentationSchema.parse(
        section.config.presentation
      );
      expect(preset).toBe(expectedPresets[widgetKey]);
      const featurePreset = preset as PublicFeatureDetailPreset;
      expect(
        publicFeatureDetailContentSchemaByPreset[featurePreset].safeParse(section.contentAr).success
      ).toBe(true);
      expect(
        publicFeatureDetailContentSchemaByPreset[featurePreset].safeParse(section.contentEn).success
      ).toBe(true);
      expect(
        publicFeatureDetailSettingsSchemaByPreset[featurePreset].safeParse(
          section.config.featureDetail
        ).success
      ).toBe(true);
      expect(section.contentAr.eyebrow).toContain("Taskedin");
      expect(section.contentEn.eyebrow).toContain("Taskedin");
    }
    expect(data[4].contentEn.mediaItems.map((item: { mediaId: string }) => item.mediaId)).toEqual([
      "draft-select-media-1",
      "draft-select-media-2",
      "draft-select-media-3"
    ]);
    expect(data[5].config.featureDetail.relatedFeaturePageIds).toEqual([
      "draft-select-feature-1",
      "draft-select-feature-2",
      "draft-select-feature-3",
      "draft-select-feature-4"
    ]);
  });

  it("never replaces an existing normalized template composition", async () => {
    const create = vi.fn();
    const prisma = {
      blockDefinition: { findUniqueOrThrow: vi.fn() },
      template: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "template-home",
            key: "home_template",
            purpose: "HOME",
            revision: 1,
            _count: { sections: 1 },
            sourcePages: []
          }
        ])
      },
      templateSection: { create, createMany: vi.fn() }
    };

    await syncTemplateCatalog(prisma, sources);

    expect(create).not.toHaveBeenCalled();
  });

  it("does not create a Template section merely because the global Block exists", async () => {
    const create = vi.fn();
    const prisma = {
      blockDefinition: { findUniqueOrThrow: vi.fn() },
      template: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "template-standard",
            key: "standard_page_template",
            purpose: "STANDARD",
            revision: 1,
            _count: { sections: 0 },
            sourcePages: []
          }
        ])
      },
      templateSection: { create, createMany: vi.fn() }
    };

    await syncTemplateCatalog(prisma, initialBlockSeedSources());

    expect(create).not.toHaveBeenCalled();
  });

  it("creates a custom-code Template section from the global Block", async () => {
    const create = vi.fn().mockResolvedValue({ id: "template-section-custom-code" });
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ id: "block-custom-code" });
    const prisma = {
      blockDefinition: { findUniqueOrThrow },
      template: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "template-blank",
            key: "blank_page_template",
            purpose: "STANDARD",
            revision: 1,
            _count: { sections: 0 },
            sourcePages: [
              {
                widgets: [
                  {
                    contentAr: defaultCustomCodeLocalizedContent("ar"),
                    contentEn: defaultCustomCodeLocalizedContent("en"),
                    config: defaultCustomCodeConfig(),
                    ordering: 0,
                    status: "ACTIVE",
                    widgetDefinition: { key: CUSTOM_CODE_RENDERER_KEY }
                  }
                ]
              }
            ]
          }
        ])
      },
      templateSection: { create, createMany: vi.fn() }
    };

    await syncTemplateCatalog(prisma, initialBlockSeedSources());

    expect(findUniqueOrThrow).toHaveBeenCalledWith({
      where: { key: CUSTOM_CODE_BLOCK_KEY },
      select: { id: true }
    });
    expect(create).toHaveBeenCalledTimes(1);
  });

  it("does not recreate sections intentionally removed from a revised template", async () => {
    const create = vi.fn();
    const prisma = {
      blockDefinition: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: "block-home-hero" })
      },
      template: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "template-home",
            key: "home_template",
            purpose: "HOME",
            revision: 2,
            _count: { sections: 0 },
            sourcePages: [
              {
                widgets: [
                  {
                    contentAr: { title: "واجهة" },
                    contentEn: { title: "Hero" },
                    config: { presentation: { preset: "homeHeroV2" } },
                    ordering: 0,
                    status: "ACTIVE",
                    widgetDefinition: { key: "hero" }
                  }
                ]
              }
            ]
          }
        ])
      },
      templateSection: { create, createMany: vi.fn() }
    };

    await syncTemplateCatalog(prisma, sources);

    expect(create).not.toHaveBeenCalled();
  });

  it("creates fresh sections once from the oldest page snapshots", async () => {
    const create = vi.fn().mockResolvedValue({ id: "template-section-home-hero" });
    const emptyTemplate = {
      id: "template-home",
      key: "home_template",
      purpose: "HOME",
      revision: 1,
      _count: { sections: 0 },
      sourcePages: [
        {
          widgets: [
            {
              contentAr: { title: "واجهة" },
              contentEn: { title: "Hero" },
              config: { presentation: { preset: "homeHeroV2" } },
              ordering: 0,
              status: "ACTIVE",
              widgetDefinition: { key: "hero" }
            }
          ]
        }
      ]
    };
    const prisma = {
      blockDefinition: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({ id: "block-home-hero" })
      },
      template: {
        findMany: vi
          .fn()
          .mockResolvedValueOnce([emptyTemplate])
          .mockResolvedValueOnce([{ ...emptyTemplate, _count: { sections: 1 } }])
      },
      templateSection: { create, createMany: vi.fn() }
    };

    await syncTemplateCatalog(prisma, sources);
    await syncTemplateCatalog(prisma, sources);

    expect(create).toHaveBeenCalledTimes(1);
    expect(create.mock.calls[0]?.[0].data).toEqual({
      templateId: "template-home",
      blockDefinitionId: "block-home-hero",
      contentAr: { title: "واجهة" },
      contentEn: { title: "Hero" },
      config: { presentation: { preset: "homeHeroV2" } },
      ordering: 0,
      status: "ACTIVE",
      isRequired: false
    });
  });

  it("backfills a blank Template custom-code snapshot with the global Block", async () => {
    const findUniqueOrThrow = vi.fn().mockResolvedValue({ id: "block-custom-code" });
    const create = vi.fn().mockResolvedValue({ id: "template-section-custom-code" });
    const prisma = {
      blockDefinition: { findUniqueOrThrow },
      template: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: "template-blank",
            key: "blank_page_template",
            purpose: "STANDARD",
            revision: 1,
            _count: { sections: 0 },
            sourcePages: [
              {
                widgets: [
                  {
                    contentAr: defaultCustomCodeLocalizedContent("ar"),
                    contentEn: defaultCustomCodeLocalizedContent("en"),
                    config: defaultCustomCodeConfig(),
                    ordering: 0,
                    status: "ACTIVE",
                    widgetDefinition: { key: "custom_code" }
                  }
                ]
              }
            ]
          }
        ])
      },
      templateSection: { create, createMany: vi.fn() }
    };

    await syncTemplateCatalog(prisma, initialBlockSeedSources());

    expect(findUniqueOrThrow).toHaveBeenCalledWith({
      where: { key: CUSTOM_CODE_BLOCK_KEY },
      select: { id: true }
    });
    expect(create).toHaveBeenCalledWith({
      data: {
        templateId: "template-blank",
        blockDefinitionId: "block-custom-code",
        contentAr: defaultCustomCodeLocalizedContent("ar"),
        contentEn: defaultCustomCodeLocalizedContent("en"),
        config: defaultCustomCodeConfig(),
        ordering: 0,
        status: "ACTIVE",
        isRequired: false
      }
    });
  });
});
