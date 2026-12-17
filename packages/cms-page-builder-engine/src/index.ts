import type {
  DefaultLanguage,
  PageStatus,
  SupportedLanguage,
  WidgetStatus
} from "@taskedin/shared-types-validation";

export * from "./policy-rich-text.ts";
export * from "./blog-rich-text.ts";
export * from "./custom-code-policy.ts";
export * from "./custom-code-document.ts";

export type LocalizedString = Partial<Record<SupportedLanguage, string>>;
export type LocalizedJson = Partial<Record<SupportedLanguage, unknown>>;

export interface WidgetDefinition {
  id: string;
  key: string;
  name: LocalizedString;
  status: WidgetStatus;
  schema: Record<string, unknown>;
  allowedTemplateKeys?: string[];
}

export interface WidgetInstance {
  id: string;
  widgetDefinitionKey: string;
  order: number;
  content: LocalizedJson;
  settings?: Record<string, unknown>;
}

export interface PageTemplateDefinition {
  id: string;
  key: string;
  name: LocalizedString;
  allowedBlockKeys: string[];
  requiredBlockKeys: string[];
  defaultSections: Array<{
    blockKey: string;
    content: LocalizedJson;
    settings?: Record<string, unknown>;
  }>;
  layoutRules?: Record<string, unknown>;
}

export interface PageDefinition {
  id: string;
  title: LocalizedString;
  slug: LocalizedString;
  templateKey: string;
  parentPageId?: string;
  status: PageStatus;
  widgets: WidgetInstance[];
  seo?: Record<string, unknown>;
}

export interface PageTreeNode {
  page: PageDefinition;
  children: PageTreeNode[];
  order: number;
}

export interface LanguageRouteConfig {
  defaultLanguage: DefaultLanguage;
  requestedLanguage: SupportedLanguage;
  localizedSlug?: string;
  parentSlugs?: string[];
  fallbackSlug?: string;
}

export interface RouteSegmentInput {
  slugAr?: string | null;
  slugEn?: string | null;
}

export interface ResolvePublicRouteInput {
  defaultLanguage: DefaultLanguage;
  targetLanguage: SupportedLanguage;
  page: RouteSegmentInput;
  parents?: RouteSegmentInput[];
}

export interface ResolvedPublicRoute {
  path: string;
  usedFallbackSlug: boolean;
  missingSlugLanguage?: SupportedLanguage;
}

export interface PublicRouteLanguageResolution {
  language: SupportedLanguage;
  pathSegments: string[];
  explicitLanguagePrefix?: SupportedLanguage;
}

export interface BreadcrumbSegment {
  title: LocalizedString;
  slug: Partial<Record<SupportedLanguage, string | null>>;
}

export interface ResolvedBreadcrumb {
  label: string;
  path: string;
}

export interface SitemapRouteInput {
  defaultLanguage: DefaultLanguage;
  page: RouteSegmentInput & { updatedAt?: Date | string | null; indexable?: boolean | null };
  parents?: RouteSegmentInput[];
}

export interface SitemapRouteEntry {
  language: SupportedLanguage;
  path: string;
  lastModified?: Date;
}

export interface ContentQaInput {
  id: string;
  titleAr?: string | null;
  titleEn?: string | null;
  slugAr?: string | null;
  slugEn?: string | null;
  seoJson?: Record<string, unknown> | null;
  widgets?: Array<{
    id: string;
    widgetDefinitionKey?: string | null;
    contentAr?: unknown;
    contentEn?: unknown;
  }>;
}

export interface ContentQaIssue {
  entityId: string;
  field: string;
  severity: "info" | "warning" | "error";
  message: string;
}

function getSlug(segment: RouteSegmentInput, language: SupportedLanguage): string | undefined {
  const value = language === "ar" ? segment.slugAr : segment.slugEn;
  return value?.trim() || undefined;
}

function fallbackSlug(segment: RouteSegmentInput): string {
  return segment.slugEn?.trim() || segment.slugAr?.trim() || "missing-slug";
}

export function resolvePublicRoute(input: ResolvePublicRouteInput): ResolvedPublicRoute {
  const isDefaultLanguage = input.defaultLanguage === input.targetLanguage;
  const prefix = isDefaultLanguage ? [] : [input.targetLanguage];
  let usedFallbackSlug = false;
  let missingSlugLanguage: SupportedLanguage | undefined;

  const segments = [...(input.parents ?? []), input.page].map((segment) => {
    const localizedSlug = getSlug(segment, input.targetLanguage);
    if (localizedSlug) {
      return localizedSlug;
    }

    usedFallbackSlug = true;
    missingSlugLanguage = input.targetLanguage;
    return fallbackSlug(segment);
  });

  const pathSegments = [...prefix, ...segments].filter((segment) => segment !== "home");
  return {
    path: pathSegments.length === 0 ? "/" : `/${pathSegments.join("/")}`,
    usedFallbackSlug,
    missingSlugLanguage
  };
}

export function resolveRequestedLanguageFromPath(
  pathSegments: string[],
  defaultLanguage: DefaultLanguage
): PublicRouteLanguageResolution {
  const [firstSegment, ...remainingSegments] = pathSegments.filter(Boolean);
  if (firstSegment === "ar" || firstSegment === "en") {
    return {
      language: firstSegment,
      pathSegments: remainingSegments,
      explicitLanguagePrefix: firstSegment
    };
  }

  return {
    language: defaultLanguage,
    pathSegments
  };
}

export function alternateLanguage(language: SupportedLanguage): SupportedLanguage {
  return language === "ar" ? "en" : "ar";
}

export function buildLocalizedRoutes(input: SitemapRouteInput): SitemapRouteEntry[] {
  if (input.page.indexable === false) return [];
  const lastModified = input.page.updatedAt ? new Date(input.page.updatedAt) : undefined;
  return (["ar", "en"] as const).map((language) => ({
    language,
    path: resolvePublicRoute({
      defaultLanguage: input.defaultLanguage,
      targetLanguage: language,
      page: input.page,
      parents: input.parents
    }).path,
    lastModified
  }));
}

export function buildHreflangUrls(input: SitemapRouteInput & { siteUrl: string }) {
  const baseUrl = input.siteUrl.replace(/\/$/, "");
  const routes = buildLocalizedRoutes(input);
  return Object.fromEntries(routes.map((route) => [route.language, `${baseUrl}${route.path}`])) as
    | Record<SupportedLanguage, string>
    | Record<string, never>;
}

export function buildBreadcrumbs(input: {
  defaultLanguage: DefaultLanguage;
  language: SupportedLanguage;
  segments: BreadcrumbSegment[];
}): ResolvedBreadcrumb[] {
  return input.segments.map((segment, index) => {
    const parents = input.segments.slice(0, index).map((parent) => ({
      slugAr: parent.slug.ar ?? undefined,
      slugEn: parent.slug.en ?? undefined
    }));
    const route = resolvePublicRoute({
      defaultLanguage: input.defaultLanguage,
      targetLanguage: input.language,
      page: {
        slugAr: segment.slug.ar ?? undefined,
        slugEn: segment.slug.en ?? undefined
      },
      parents
    });
    return {
      label:
        (input.language === "ar" ? segment.title.ar : segment.title.en) ??
        segment.title.en ??
        segment.title.ar ??
        route.path,
      path: route.path
    };
  });
}

export function findMissingContentIssues(page: ContentQaInput): ContentQaIssue[] {
  const issues: ContentQaIssue[] = [];
  const requiredTextFields = [
    ["titleAr", page.titleAr],
    ["titleEn", page.titleEn],
    ["slugAr", page.slugAr],
    ["slugEn", page.slugEn]
  ] as const;

  for (const [field, value] of requiredTextFields) {
    if (!value?.trim()) {
      issues.push({
        entityId: page.id,
        field,
        severity: "error",
        message: `${field} is missing.`
      });
    }
  }

  if (!page.seoJson || Object.keys(page.seoJson).length === 0) {
    issues.push({
      entityId: page.id,
      field: "seoJson",
      severity: "warning",
      message: "SEO metadata is missing."
    });
  }

  for (const widget of page.widgets ?? []) {
    if (!widget.contentAr) {
      issues.push({
        entityId: widget.id,
        field: "contentAr",
        severity: "warning",
        message: "Arabic widget content is missing."
      });
    }
    if (!widget.contentEn) {
      issues.push({
        entityId: widget.id,
        field: "contentEn",
        severity: "warning",
        message: "English widget content is missing."
      });
    }
  }

  return issues;
}
