import {
  CUSTOM_CODE_MAX_INSTANCES,
  CUSTOM_CODE_RENDERER_KEY
} from "@taskedin/shared-types-validation";

import { validateCustomCodeWrite } from "../../cms/shared/custom-code-write-validation.js";
import { normalizeSectionConfig } from "../../cms/shared/section-config-validation.js";
import { normalizeSectionContent } from "../../cms/shared/section-content-validation.js";
import type { ContentPackageV1, ContentSyncRecordV1, NaturalKey } from "./contracts.js";
import { EXCLUDED_BLOCK_KEYS } from "./natural-keys.js";
import { REFERENCE_TOKEN_PREFIX } from "./reference-map.js";

export interface ValidatedPackageSections {
  blockDefaults: number;
  templateSections: number;
  pageWidgets: number;
}

export interface PackageSectionValidationOptions {
  targetIdsByNaturalKey?: ReadonlyMap<NaturalKey, string>;
}

const asObject = (value: unknown, label: string): Record<string, unknown> => {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value as Record<string, unknown>;
};

const nullableObject = (value: unknown): Record<string, unknown> | null | undefined => {
  if (value === null || value === undefined) return value;
  return asObject(value, "Section config");
};

const recordMap = (rows: readonly ContentSyncRecordV1[] | undefined) =>
  new Map((rows ?? []).map((record) => [record.naturalKey, record]));

const referenceAliases = (
  naturalKey: NaturalKey,
  options: PackageSectionValidationOptions
): string[] => {
  const aliases = [`${REFERENCE_TOKEN_PREFIX}${naturalKey}`];
  const targetId = options.targetIdsByNaturalKey?.get(naturalKey);
  if (targetId) aliases.push(targetId);
  return aliases;
};

export const validatePackageSections = (
  pkg: ContentPackageV1,
  options: PackageSectionValidationOptions = {}
): ValidatedPackageSections => {
  const widgets = recordMap(pkg.records.widget);
  const blocks = recordMap(pkg.records.block);
  const rendererByWidgetReference = new Map<string, string>();
  for (const [naturalKey, record] of widgets) {
    const key = String(record.data.key ?? naturalKey.slice("widget:".length));
    for (const alias of referenceAliases(naturalKey, options))
      rendererByWidgetReference.set(alias, key);
  }
  const rendererByBlockReference = new Map<string, string>();
  for (const [naturalKey, record] of blocks) {
    const blockKey = String(record.data.key ?? naturalKey.slice("block:".length));
    if (EXCLUDED_BLOCK_KEYS.has(blockKey))
      throw new Error(`Retired Block is forbidden: ${blockKey}`);
    const renderer = rendererByWidgetReference.get(String(record.data.widgetDefinitionId));
    if (!renderer) throw new Error(`Unknown renderer for ${naturalKey}`);
    for (const alias of referenceAliases(naturalKey, options))
      rendererByBlockReference.set(alias, renderer);
  }

  const validateSection = (record: ContentSyncRecordV1, renderer: string, label: string) => {
    const contentAr = asObject(record.data.contentAr, `${label} Arabic content`);
    const contentEn = asObject(record.data.contentEn, `${label} English content`);
    const config = nullableObject(record.data.config);
    if (renderer === CUSTOM_CODE_RENDERER_KEY) {
      validateCustomCodeWrite({ contentAr, contentEn, config });
    } else {
      const normalizedConfig = normalizeSectionConfig(renderer, config);
      normalizeSectionContent(renderer, contentAr, contentEn, normalizedConfig);
    }
  };

  for (const [naturalKey, record] of blocks) {
    const renderer = rendererByWidgetReference.get(String(record.data.widgetDefinitionId));
    if (!renderer) throw new Error(`Unknown renderer for ${naturalKey}`);
    validateSection(
      {
        ...record,
        data: {
          contentAr: record.data.defaultContentAr,
          contentEn: record.data.defaultContentEn,
          config: record.data.defaultConfig
        }
      },
      renderer,
      naturalKey
    );
  }

  const activeCustomByOwner = new Map<string, number>();
  const validateOwned = (rows: readonly ContentSyncRecordV1[] | undefined, ownerField: string) => {
    for (const record of rows ?? []) {
      const renderer =
        rendererByBlockReference.get(String(record.data.blockDefinitionId)) ??
        rendererByWidgetReference.get(String(record.data.widgetDefinitionId));
      if (!renderer) throw new Error(`Unknown renderer for ${record.naturalKey}`);
      validateSection(record, renderer, record.naturalKey);
      if (renderer === CUSTOM_CODE_RENDERER_KEY && record.data.status === "ACTIVE") {
        const owner = String(record.data[ownerField]);
        activeCustomByOwner.set(owner, (activeCustomByOwner.get(owner) ?? 0) + 1);
      }
    }
  };
  validateOwned(pkg.records["template-section"], "templateId");
  validateOwned(pkg.records["page-widget"], "pageId");
  for (const [owner, count] of activeCustomByOwner) {
    if (count > CUSTOM_CODE_MAX_INSTANCES) {
      throw new Error(
        `Owner ${owner} may contain at most ${CUSTOM_CODE_MAX_INSTANCES} custom-code sections`
      );
    }
  }

  return {
    blockDefaults: blocks.size,
    templateSections: pkg.records["template-section"]?.length ?? 0,
    pageWidgets: pkg.records["page-widget"]?.length ?? 0
  };
};
