import type { PrismaService } from "../database/prisma.service.js";
import { publicComparisonConfigs } from "./public-pricing-widgets.js";
import { randomUUID } from "node:crypto";
import type { Prisma } from "@taskedin/database/client";
import { validateCustomCodePolicy } from "@taskedin/cms-page-builder-engine";
import {
  CUSTOM_CODE_RENDERER_KEY,
  customCodePublicConfigSchema,
  customCodePublicContentSchema,
  customCodeWriteSchema,
  sanitizePublicCanonicalUrl
} from "@taskedin/shared-types-validation";

const pageIdentity = {
  id: true,
  purpose: true,
  titleAr: true,
  titleEn: true,
  slugAr: true,
  slugEn: true
} as const;

// Feature and blog responses need only the route and its published parent.
export function publicPageSummarySelect() {
  return {
    ...pageIdentity,
    parentId: true,
    parent: {
      select: {
        ...pageIdentity,
        status: true
      }
    }
  } satisfies Prisma.PageSelect;
}

// Select active widgets and published children at the database boundary.
export function safePageSelect() {
  return {
    ...publicPageSummarySelect(),
    seoJson: true,
    ogJson: true,
    canonicalUrlAr: true,
    canonicalUrlEn: true,
    indexable: true,
    publishedAt: true,
    updatedAt: true,
    sourceTemplate: {
      select: {
        key: true,
        nameAr: true,
        nameEn: true
      }
    },
    children: {
      where: { status: "PUBLISHED" },
      orderBy: { ordering: "asc" },
      select: {
        ...pageIdentity,
        parentId: true,
        sourceTemplate: {
          select: {
            key: true,
            nameAr: true,
            nameEn: true
          }
        }
      }
    },
    widgets: {
      where: { status: "ACTIVE", widgetDefinition: { status: "ACTIVE" } },
      select: {
        id: true,
        contentAr: true,
        contentEn: true,
        config: true,
        ordering: true,
        widgetDefinition: {
          select: {
            id: true,
            key: true,
            nameAr: true,
            nameEn: true
          }
        }
      },
      orderBy: { ordering: "asc" }
    }
  } satisfies Prisma.PageSelect;
}

type SafePageRow = Prisma.PageGetPayload<{ select: ReturnType<typeof safePageSelect> }>;
type PublicPageSummaryRow = Prisma.PageGetPayload<{
  select: ReturnType<typeof publicPageSummarySelect>;
}>;

// Keep executable custom code in the sandbox. Only return validated frame data to the page.
function projectPublicWidget(
  widget: SafePageRow["widgets"][number],
  comparison?: Prisma.JsonObject
) {
  const widgetDefinition = widget.widgetDefinition
    ? {
        id: widget.widgetDefinition.id,
        key: widget.widgetDefinition.key,
        nameAr: widget.widgetDefinition.nameAr,
        nameEn: widget.widgetDefinition.nameEn
      }
    : undefined;
  if (widget.widgetDefinition?.key !== CUSTOM_CODE_RENDERER_KEY) {
    return {
      id: widget.id,
      contentAr: widget.contentAr,
      contentEn: widget.contentEn,
      config: comparison ?? widget.config,
      ordering: widget.ordering,
      widgetDefinition
    };
  }

  const source = customCodeWriteSchema.safeParse({
    contentAr: widget.contentAr,
    contentEn: widget.contentEn,
    config: widget.config
  });
  if (!source.success || !validateCustomCodePolicy(source.data).success) return null;
  return {
    id: widget.id,
    contentAr: customCodePublicContentSchema.parse({
      version: 1,
      frameTitle: source.data.contentAr.frameTitle
    }),
    contentEn: customCodePublicContentSchema.parse({
      version: 1,
      frameTitle: source.data.contentEn.frameTitle
    }),
    config: customCodePublicConfigSchema.parse({
      version: 1,
      frame: source.data.config.frame,
      ...(source.data.config.sectionBackground
        ? { sectionBackground: source.data.config.sectionBackground }
        : {}),
      instanceToken: randomUUID()
    }),
    ordering: widget.ordering,
    widgetDefinition
  };
}

export function projectPublicPageSummary(row: PublicPageSummaryRow) {
  const parent =
    row.parent?.status === "PUBLISHED"
      ? {
          id: row.parent.id,
          purpose: row.parent.purpose ?? "STANDARD",
          titleAr: row.parent.titleAr,
          titleEn: row.parent.titleEn,
          slugAr: row.parent.slugAr,
          slugEn: row.parent.slugEn,
          parentId: null
        }
      : null;

  return {
    id: row.id,
    purpose: row.purpose ?? "STANDARD",
    titleAr: row.titleAr,
    titleEn: row.titleEn,
    slugAr: row.slugAr,
    slugEn: row.slugEn,
    parentId: parent?.id ?? null,
    parent
  };
}

export async function projectPublicPage(row: SafePageRow, prisma: PrismaService) {
  const comparisons = await publicComparisonConfigs(prisma, row.widgets ?? []);
  const { parent, ...summary } = projectPublicPageSummary(row);

  return {
    ...summary,
    seoJson: row.seoJson,
    ogJson: row.ogJson,
    canonicalUrlAr: sanitizePublicCanonicalUrl(row.canonicalUrlAr),
    canonicalUrlEn: sanitizePublicCanonicalUrl(row.canonicalUrlEn),
    indexable: row.indexable,
    publishedAt: row.publishedAt,
    updatedAt: row.updatedAt,
    template: row.sourceTemplate
      ? {
          key: row.sourceTemplate.key,
          nameAr: row.sourceTemplate.nameAr,
          nameEn: row.sourceTemplate.nameEn
        }
      : undefined,
    parent,
    children: (row.children ?? []).map((child) => ({
      id: child.id,
      purpose: child.purpose ?? "STANDARD",
      titleAr: child.titleAr,
      titleEn: child.titleEn,
      slugAr: child.slugAr,
      slugEn: child.slugEn,
      parentId: child.parentId,
      template: child.sourceTemplate
        ? {
            key: child.sourceTemplate.key,
            nameAr: child.sourceTemplate.nameAr,
            nameEn: child.sourceTemplate.nameEn
          }
        : undefined
    })),
    widgets: (row.widgets ?? []).flatMap((widget) => {
      const projected = projectPublicWidget(widget, comparisons.get(widget.id));
      return projected ? [projected] : [];
    })
  };
}
