import type { NaturalKey, SyncEntityKind } from "./contracts.js";
import { sha256Hex } from "./canonical.js";

interface IdRecord {
  id: string;
}

interface KeyRecord extends IdRecord {
  key: string;
}

interface OrderedRecord extends IdRecord {
  ordering: number;
}

interface PageKeySource extends IdRecord {
  purpose: string;
  slugEn: string;
  parentId: string | null;
}

export interface KeySourceSnapshot {
  widgetDefinitions?: readonly KeyRecord[];
  blockDefinitions?: readonly KeyRecord[];
  templates?: readonly KeyRecord[];
  templateSections?: readonly (OrderedRecord & { templateId: string })[];
  pages?: readonly PageKeySource[];
  pageWidgets?: readonly (OrderedRecord & { pageId: string })[];
  popupCampaigns?: readonly IdRecord[];
  mediaFiles?: readonly (IdRecord & { storageKey: string })[];
  externalLinks?: readonly KeyRecord[];
  faqCategories?: readonly KeyRecord[];
  faqItems?: readonly (OrderedRecord & {
    categoryId?: string | null;
    categoryKey?: string | null;
    questionEn: string;
    questionAr: string;
  })[];
  onboardingCategories?: readonly KeyRecord[];
  onboardingVideos?: readonly (OrderedRecord & {
    categoryId?: string | null;
    titleEn: string;
    titleAr: string;
  })[];
  features?: readonly (IdRecord & { pageId: string })[];
  featureCategories?: readonly (IdRecord & { slugEn: string; slugAr: string })[];
  blogCategories?: readonly (IdRecord & { slugEn: string; slugAr: string })[];
  blogTags?: readonly (IdRecord & { slugEn: string; slugAr: string })[];
  blogPosts?: readonly (IdRecord & {
    pageId?: string | null;
    slugEn: string;
    slugAr: string;
  })[];
  pricingPlans?: readonly KeyRecord[];
  pricingModules?: readonly (OrderedRecord & { nameEn: string; nameAr: string })[];
  pricingRows?: readonly (OrderedRecord & { labelEn: string; labelAr: string })[];
}

export interface NaturalKeyEntry {
  kind: SyncEntityKind;
  sourceId: string;
  naturalKey: NaturalKey;
}

export interface NaturalKeyIndex {
  bySourceId: ReadonlyMap<string, NaturalKey>;
  byNaturalKey: ReadonlyMap<NaturalKey, NaturalKeyEntry>;
  excludedSourceIds: ReadonlySet<string>;
}

export const EXCLUDED_BLOCK_KEYS = new Set(["home.cards_grid.featuresWheelV3"]);
export const EXCLUDED_TEMPLATE_KEYS = new Set(["test_new"]);
export const EXCLUDED_PAGE_SLUGS_EN = new Set(["test", "test-block"]);

const bilingualDigest = (english: string, arabic: string) => sha256Hex(`${english}\0${arabic}`);

export const buildNaturalKeyIndex = (snapshot: KeySourceSnapshot): NaturalKeyIndex => {
  const bySourceId = new Map<string, NaturalKey>();
  const byNaturalKey = new Map<NaturalKey, NaturalKeyEntry>();
  const excludedSourceIds = new Set<string>();

  const add = (kind: SyncEntityKind, sourceId: string, key: string) => {
    const naturalKey = `${kind}:${key}` as NaturalKey;
    if (bySourceId.has(sourceId)) throw new Error(`Duplicate source identifier: ${sourceId}`);
    if (byNaturalKey.has(naturalKey)) throw new Error(`Ambiguous natural key: ${naturalKey}`);
    const entry = { kind, sourceId, naturalKey };
    bySourceId.set(sourceId, naturalKey);
    byNaturalKey.set(naturalKey, entry);
  };

  for (const row of snapshot.widgetDefinitions ?? []) add("widget", row.id, row.key);
  for (const row of snapshot.blockDefinitions ?? []) {
    if (EXCLUDED_BLOCK_KEYS.has(row.key)) excludedSourceIds.add(row.id);
    else add("block", row.id, row.key);
  }
  for (const row of snapshot.templates ?? []) {
    if (EXCLUDED_TEMPLATE_KEYS.has(row.key)) excludedSourceIds.add(row.id);
    else add("template", row.id, row.key);
  }

  const templates = new Map((snapshot.templates ?? []).map((row) => [row.id, row]));
  for (const row of snapshot.templateSections ?? []) {
    const template = templates.get(row.templateId);
    if (!template) throw new Error(`Missing Template for Template Section ${row.id}`);
    if (excludedSourceIds.has(template.id)) excludedSourceIds.add(row.id);
    else add("template-section", row.id, `${template.key}:${row.ordering}`);
  }

  const pages = new Map((snapshot.pages ?? []).map((row) => [row.id, row]));
  for (const row of pages.values()) {
    if (EXCLUDED_PAGE_SLUGS_EN.has(row.slugEn)) excludedSourceIds.add(row.id);
  }
  const pagePathMemo = new Map<string, string>();
  const pagePath = (id: string, active = new Set<string>()): string => {
    const cached = pagePathMemo.get(id);
    if (cached) return cached;
    if (active.has(id)) throw new Error(`Cyclic Page ancestry at ${id}`);
    const page = pages.get(id);
    if (!page) throw new Error(`Missing Page parent: ${id}`);
    active.add(id);
    const path = page.parentId ? `${pagePath(page.parentId, active)}/${page.slugEn}` : page.slugEn;
    active.delete(id);
    pagePathMemo.set(id, path);
    return path;
  };
  for (const row of pages.values()) {
    const path = pagePath(row.id);
    if (!excludedSourceIds.has(row.id)) add("page", row.id, `${row.purpose}:${path}`);
  }
  for (const row of snapshot.pageWidgets ?? []) {
    if (excludedSourceIds.has(row.pageId)) {
      excludedSourceIds.add(row.id);
      continue;
    }
    const ownerKey = bySourceId.get(row.pageId);
    if (!ownerKey) throw new Error(`Missing Page for Page Widget ${row.id}`);
    add("page-widget", row.id, `${ownerKey}:${row.ordering}`);
  }

  for (const row of snapshot.popupCampaigns ?? []) add("popup", row.id, row.id);

  for (const row of snapshot.mediaFiles ?? []) add("media", row.id, row.storageKey);
  for (const row of snapshot.externalLinks ?? []) add("external-link", row.id, row.key);
  for (const row of snapshot.faqCategories ?? []) add("faq-category", row.id, row.key);
  const faqCategoryKeys = new Map((snapshot.faqCategories ?? []).map((row) => [row.id, row.key]));
  for (const row of snapshot.faqItems ?? []) {
    const category =
      row.categoryKey ?? (row.categoryId ? faqCategoryKeys.get(row.categoryId) : null);
    if (row.categoryId && !category) throw new Error(`Missing FAQ Category for FAQ Item ${row.id}`);
    add(
      "faq-item",
      row.id,
      `${category ?? "uncategorized"}:${row.ordering}:${bilingualDigest(row.questionEn, row.questionAr)}`
    );
  }
  for (const row of snapshot.onboardingCategories ?? [])
    add("onboarding-category", row.id, row.key);
  const onboardingCategoryKeys = new Map(
    (snapshot.onboardingCategories ?? []).map((row) => [row.id, row.key])
  );
  for (const row of snapshot.onboardingVideos ?? []) {
    const category = row.categoryId ? onboardingCategoryKeys.get(row.categoryId) : null;
    if (row.categoryId && !category)
      throw new Error(`Missing Onboarding Category for video ${row.id}`);
    add(
      "onboarding-video",
      row.id,
      `${category ?? "uncategorized"}:${row.ordering}:${bilingualDigest(row.titleEn, row.titleAr)}`
    );
  }
  for (const row of snapshot.features ?? []) {
    const ownerKey = bySourceId.get(row.pageId);
    if (!ownerKey) throw new Error(`Missing Page for Feature ${row.id}`);
    add("feature", row.id, ownerKey);
  }
  for (const row of snapshot.featureCategories ?? [])
    add("feature-category", row.id, `${row.slugEn}:${row.slugAr}`);
  for (const row of snapshot.blogCategories ?? [])
    add("blog-category", row.id, `${row.slugEn}:${row.slugAr}`);
  for (const row of snapshot.blogTags ?? []) add("blog-tag", row.id, `${row.slugEn}:${row.slugAr}`);
  for (const row of snapshot.blogPosts ?? []) {
    const ownerKey = row.pageId ? bySourceId.get(row.pageId) : null;
    if (row.pageId && !ownerKey) throw new Error(`Missing Page for Blog Post ${row.id}`);
    add("blog", row.id, ownerKey ? `page:${ownerKey}` : `slug:${row.slugEn}:${row.slugAr}`);
  }
  for (const row of snapshot.pricingPlans ?? []) add("pricing-plan", row.id, row.key);
  for (const row of snapshot.pricingModules ?? [])
    add("pricing-module", row.id, `${row.ordering}:${bilingualDigest(row.nameEn, row.nameAr)}`);
  for (const row of snapshot.pricingRows ?? [])
    add("pricing-row", row.id, `${row.ordering}:${bilingualDigest(row.labelEn, row.labelAr)}`);

  return { bySourceId, byNaturalKey, excludedSourceIds };
};
