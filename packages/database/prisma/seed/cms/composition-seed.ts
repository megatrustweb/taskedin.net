import type { Prisma, PrismaClient } from "@taskedin/database/client";
import type { PagePurpose } from "@taskedin/shared-types-validation";
import { featureDetailTemplates } from "../../../../shared-types-validation/src/feature-detail-templates.ts";

import {
  CUSTOM_CODE_BLOCK_KEY,
  CUSTOM_CODE_RENDERER_KEY
} from "../../../../shared-types-validation/src/custom-code.ts";
import { productLanding } from "./custom-code-example.ts";
import {
  blockIdentityKey,
  compositionMatchesTemplate,
  presentationPreset
} from "../../composition/legacy-composition-mapping.ts";
import { blockCatalog, type BlockCatalogEntry } from "./block-catalog.ts";
import { relatedArticlesDefaults, relatedArticlesKey } from "./related-articles.ts";
import {
  featureDetailDefaults,
  featureTemplateSections,
  type FeatureTemplateReferences
} from "./feature-detail-template.ts";
import { templateCatalog } from "./templates.ts";

export type BlockSeedSource = {
  contentAr: Prisma.InputJsonValue;
  contentEn: Prisma.InputJsonValue;
  config: Prisma.InputJsonValue | null;
};

export type BlockSeedSources = ReadonlyMap<string, BlockSeedSource>;

export const customCodeBlockSeedSource: BlockSeedSource = productLanding;

function canonicalBlockIdentity(input: {
  purpose: PagePurpose;
  rendererKey: string;
  config: unknown;
}): string {
  if (input.rendererKey === CUSTOM_CODE_RENDERER_KEY) {
    return CUSTOM_CODE_BLOCK_KEY;
  }

  return blockIdentityKey({
    purpose: input.purpose,
    rendererKey: input.rendererKey,
    preset: presentationPreset(input.config)
  });
}

type BlockCatalogPrisma = {
  widgetDefinition: {
    findUniqueOrThrow(args: { where: { key: string }; select: { id: true } }): Promise<{
      id: string;
    }>;
  };
  blockDefinition: {
    upsert(args: {
      where: { key: string };
      update: {
        nameAr: string;
        nameEn: string;
        descriptionAr?: string;
        descriptionEn?: string;
        category: string;
        styleKey: string;
        widgetDefinitionId: string;
        catalogRevision: number;
        schemaVersion: number;
        defaultContentAr?: Prisma.InputJsonValue;
        defaultContentEn?: Prisma.InputJsonValue;
        defaultConfig?: Prisma.InputJsonValue;
      };
      create: {
        key: string;
        nameAr: string;
        nameEn: string;
        descriptionAr?: string;
        descriptionEn?: string;
        category: string;
        styleKey: string;
        widgetDefinitionId: string;
        defaultContentAr: Prisma.InputJsonValue;
        defaultContentEn: Prisma.InputJsonValue;
        defaultConfig?: Prisma.InputJsonValue;
        status: "ACTIVE";
        catalogRevision: number;
        schemaVersion: number;
      };
    }): Promise<unknown>;
  };
};

export type BlockSourceRow = {
  contentAr: Prisma.JsonValue;
  contentEn: Prisma.JsonValue;
  config: Prisma.JsonValue | null;
  page: { purpose: PagePurpose | null };
  widgetDefinition: { key: string };
};

type TemplateSourceWidget = {
  contentAr: Prisma.InputJsonValue;
  contentEn: Prisma.InputJsonValue;
  config: Prisma.InputJsonValue | null;
  ordering: number;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  widgetDefinition: { key: string };
};

type TemplateSourceRow = {
  id: string;
  key: string;
  purpose: PagePurpose;
  revision: number;
  _count: { sections: number };
  sourcePages: Array<{ widgets: TemplateSourceWidget[] }>;
};

type TemplateSeedSection = {
  templateId: string;
  blockDefinitionId: string;
  contentAr: Prisma.InputJsonValue;
  contentEn: Prisma.InputJsonValue;
  config?: Prisma.InputJsonValue;
  ordering: number;
  status: "DRAFT" | "ACTIVE" | "ARCHIVED";
  isRequired: boolean;
};

type TemplateCatalogPrisma = {
  template: {
    findMany(args: object): Promise<TemplateSourceRow[]>;
  };
  blockDefinition: {
    findUniqueOrThrow(args: { where: { key: string }; select: { id: true } }): Promise<{
      id: string;
    }>;
  };
  templateSection: {
    create(args: { data: TemplateSeedSection }): Promise<unknown>;
    createMany(args: { data: TemplateSeedSection[] }): Promise<unknown>;
  };
};

type LineagePageWidgetRow = {
  id: string;
  blockDefinitionId: string;
  sourceTemplateId: string | null;
  sourceTemplateSectionId: string | null;
  config: Prisma.JsonValue | null;
  ordering: number;
  page: { purpose: PagePurpose | null; sourceTemplateId: string | null };
  widgetDefinition: { key: string };
};

type CompositionPageRow = {
  id: string;
  compositionMode: "TEMPLATE" | "CUSTOM";
  widgets: Array<{ blockDefinition: { key: string } }>;
  sourceTemplate: {
    sections: Array<{ blockDefinition: { key: string } }>;
  };
};

type CompositionLineagePrisma = {
  pageWidget: {
    findMany(args: object): Promise<LineagePageWidgetRow[]>;
    update(args: {
      where: { id: string };
      data: {
        blockDefinitionId: string;
        sourceTemplateId: string;
        sourceTemplateSectionId: string | null;
      };
    }): Promise<unknown>;
  };
  blockDefinition: {
    findUniqueOrThrow(args: { where: { key: string }; select: { id: true } }): Promise<{
      id: string;
    }>;
  };
  templateSection: {
    findFirst(args: object): Promise<{ id: string } | null>;
  };
  page: {
    findMany(args: object): Promise<CompositionPageRow[]>;
    update(args: { where: { id: string }; data: { compositionMode: "CUSTOM" } }): Promise<unknown>;
  };
};

export async function syncBlockCatalog(
  prisma: BlockCatalogPrisma | PrismaClient,
  sources: BlockSeedSources,
  entries: readonly BlockCatalogEntry[] = blockCatalog,
  hydrateDefaults = false
): Promise<void> {
  const client = prisma as BlockCatalogPrisma;
  for (const entry of entries) {
    const source = sources.get(entry.key);
    if (!source) {
      throw new Error(`Missing canonical source for block ${entry.key}`);
    }

    const renderer = await client.widgetDefinition.findUniqueOrThrow({
      where: { key: entry.rendererKey },
      select: { id: true }
    });

    await client.blockDefinition.upsert({
      where: { key: entry.key },
      update: {
        nameAr: entry.nameAr,
        nameEn: entry.nameEn,
        descriptionAr: entry.descriptionAr,
        descriptionEn: entry.descriptionEn,
        category: entry.category,
        styleKey: entry.styleKey,
        widgetDefinitionId: renderer.id,
        catalogRevision: entry.catalogRevision,
        schemaVersion: entry.schemaVersion,
        ...(hydrateDefaults
          ? {
              defaultContentAr: source.contentAr,
              defaultContentEn: source.contentEn,
              ...(source.config === null ? {} : { defaultConfig: source.config })
            }
          : {})
      },
      create: {
        key: entry.key,
        nameAr: entry.nameAr,
        nameEn: entry.nameEn,
        descriptionAr: entry.descriptionAr,
        descriptionEn: entry.descriptionEn,
        category: entry.category,
        styleKey: entry.styleKey,
        widgetDefinitionId: renderer.id,
        defaultContentAr: source.contentAr,
        defaultContentEn: source.contentEn,
        ...(source.config === null ? {} : { defaultConfig: source.config }),
        status: "ACTIVE",
        catalogRevision: entry.catalogRevision,
        schemaVersion: entry.schemaVersion
      }
    });
  }
}

export function initialBlockSeedSources(
  entries: readonly BlockCatalogEntry[] = blockCatalog
): BlockSeedSources {
  const sources = new Map<string, BlockSeedSource>(
    entries.map((entry) => [
      entry.key,
      {
        contentAr: { taskedinSeedPlaceholder: true },
        contentEn: { taskedinSeedPlaceholder: true },
        config: null
      }
    ])
  );
  const featureSources = featureDetailDefaults("v1");
  for (const block of entries) {
    if (block.key === relatedArticlesKey) sources.set(block.key, relatedArticlesDefaults);
    if (block.purpose === "FEATURE_DETAIL") {
      const source = featureSources.get(block.rendererKey);
      if (!source) throw new Error(`Missing Feature Detail default for ${block.key}.`);
      sources.set(block.key, source);
    }
  }
  if (entries.some((entry) => entry.key === CUSTOM_CODE_BLOCK_KEY)) {
    sources.set(CUSTOM_CODE_BLOCK_KEY, customCodeBlockSeedSource);
  }
  return sources;
}

export async function syncTemplateCatalog(
  prisma: TemplateCatalogPrisma | PrismaClient,
  sources: BlockSeedSources,
  references?: FeatureTemplateReferences
): Promise<void> {
  const client = prisma as TemplateCatalogPrisma;
  const templates = await client.template.findMany({
    include: {
      _count: { select: { sections: true } },
      sourcePages: {
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        take: 1,
        include: {
          widgets: {
            orderBy: [{ ordering: "asc" }, { id: "asc" }],
            include: { widgetDefinition: { select: { key: true } } }
          }
        }
      }
    }
  });

  for (const template of templates) {
    if (template._count.sections > 0 || template.revision > 1) {
      continue;
    }

    const featureTemplate = featureDetailTemplates.find(({ key }) => key === template.key);
    if (featureTemplate) {
      const sections = featureTemplateSections(featureTemplate, references);
      await seedFeatureDetailTemplate(client, template.id, sections);
      continue;
    }

    const catalogEntry = templateCatalog.find((entry) => entry.key === template.key);
    for (const widget of template.sourcePages[0]?.widgets ?? []) {
      const key = canonicalBlockIdentity({
        purpose: template.purpose,
        rendererKey: widget.widgetDefinition.key,
        config: widget.config
      });
      if (!sources.has(key)) {
        throw new Error(`Missing canonical source for template block ${key}`);
      }
      const block = await client.blockDefinition.findUniqueOrThrow({
        where: { key },
        select: { id: true }
      });

      await client.templateSection.create({
        data: {
          templateId: template.id,
          blockDefinitionId: block.id,
          contentAr: widget.contentAr,
          contentEn: widget.contentEn,
          ...(widget.config === null ? {} : { config: widget.config }),
          ordering: widget.ordering,
          status: widget.status,
          isRequired:
            catalogEntry?.requiredRendererKeys.includes(widget.widgetDefinition.key) ?? false
        }
      });
    }
  }
}

async function seedFeatureDetailTemplate(
  client: TemplateCatalogPrisma,
  templateId: string,
  sections: ReturnType<typeof featureTemplateSections>
) {
  const data = await Promise.all(
    sections.map(async ({ block, source }, ordering): Promise<TemplateSeedSection> => {
      const { id } = await client.blockDefinition.findUniqueOrThrow({
        where: { key: block.key },
        select: { id: true }
      });
      return {
        templateId,
        blockDefinitionId: id,
        ...source,
        ordering,
        status: "ACTIVE",
        isRequired: true
      };
    })
  );
  await client.templateSection.createMany({ data });
}

export function collectBlockSeedSources(rows: readonly BlockSourceRow[]): BlockSeedSources {
  const sources = new Map<string, BlockSeedSource>();

  for (const row of rows) {
    if (row.page.purpose === null || row.contentAr === null || row.contentEn === null) {
      continue;
    }
    const key = canonicalBlockIdentity({
      purpose: row.page.purpose,
      rendererKey: row.widgetDefinition.key,
      config: row.config
    });
    // FAQs reuse the Contact hero but own their help copy and support link.
    if (key === "contact.inner_hero.contactHero" && row.page.purpose !== "CONTACT") continue;
    // About owns its section copy, while Home supplies the shared Checklist defaults.
    if (key === "home.benefits.mediaSplit" && row.page.purpose === "ABOUT") continue;
    // The directory customizes these two sections only for its own page.
    if (
      row.page.purpose === "FEATURES_INDEX" &&
      (key === "home.app_store_links.storeDownload" || key === "about.rich_text.aboutStory")
    )
      continue;
    // Page-authored scripts must never become defaults for unrelated pages.
    if (key === CUSTOM_CODE_BLOCK_KEY) {
      sources.set(key, customCodeBlockSeedSource);
      continue;
    }
    if (!sources.has(key)) {
      sources.set(key, {
        contentAr: row.contentAr as Prisma.InputJsonValue,
        contentEn: row.contentEn as Prisma.InputJsonValue,
        config: row.config as Prisma.InputJsonValue | null
      });
    }
  }

  return sources;
}

export async function loadBlockSeedSources(prisma: PrismaClient): Promise<BlockSeedSources> {
  const rows = await prisma.pageWidget.findMany({
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: {
      contentAr: true,
      contentEn: true,
      config: true,
      page: { select: { purpose: true } },
      widgetDefinition: { select: { key: true } }
    }
  });

  const sources = new Map(initialBlockSeedSources());
  for (const [key, source] of collectBlockSeedSources(rows)) {
    sources.set(key, source);
  }
  return sources;
}

export async function syncCompositionLineage(
  prisma: CompositionLineagePrisma | PrismaClient
): Promise<void> {
  const client = prisma as CompositionLineagePrisma;
  const pageWidgets = await client.pageWidget.findMany({
    include: {
      page: { select: { purpose: true, sourceTemplateId: true } },
      widgetDefinition: { select: { key: true } }
    },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }]
  });

  for (const pageWidget of pageWidgets) {
    if (pageWidget.page.purpose === null || pageWidget.page.sourceTemplateId === null) {
      throw new Error(
        `Page section ${pageWidget.id} has no composition purpose or source template.`
      );
    }
    const key = canonicalBlockIdentity({
      purpose: pageWidget.page.purpose,
      rendererKey: pageWidget.widgetDefinition.key,
      config: pageWidget.config
    });
    const block = pageWidget.blockDefinitionId
      ? { id: pageWidget.blockDefinitionId }
      : await client.blockDefinition.findUniqueOrThrow({
          where: { key },
          select: { id: true }
        });
    const templateSection = await client.templateSection.findFirst({
      where: {
        templateId: pageWidget.page.sourceTemplateId,
        ordering: pageWidget.ordering,
        blockDefinitionId: block.id
      },
      select: { id: true }
    });

    const sourceTemplateSectionId = templateSection?.id ?? null;
    if (
      pageWidget.sourceTemplateId !== pageWidget.page.sourceTemplateId ||
      pageWidget.sourceTemplateSectionId !== sourceTemplateSectionId
    ) {
      await client.pageWidget.update({
        where: { id: pageWidget.id },
        data: {
          blockDefinitionId: block.id,
          sourceTemplateId: pageWidget.page.sourceTemplateId,
          sourceTemplateSectionId
        }
      });
    }
  }

  const pages = await client.page.findMany({
    include: {
      widgets: {
        orderBy: [{ ordering: "asc" }, { id: "asc" }],
        select: { blockDefinition: { select: { key: true } } }
      },
      sourceTemplate: {
        select: {
          sections: {
            orderBy: [{ ordering: "asc" }, { id: "asc" }],
            select: { blockDefinition: { select: { key: true } } }
          }
        }
      }
    }
  });

  for (const page of pages) {
    if (page.compositionMode === "CUSTOM") {
      continue;
    }
    const pageIdentities = page.widgets.map((widget) => widget.blockDefinition.key);
    const templateIdentities = page.sourceTemplate.sections.map(
      (section) => section.blockDefinition.key
    );
    if (!compositionMatchesTemplate(pageIdentities, templateIdentities)) {
      await client.page.update({
        where: { id: page.id },
        data: { compositionMode: "CUSTOM" }
      });
    }
  }
}
