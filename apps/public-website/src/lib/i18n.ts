import type { PublicCtaRoute } from "@taskedin/shared-types-validation";

import type {
  DefaultLanguage,
  JsonObject,
  JsonValue,
  PublicPage,
  SupportedLanguage
} from "./types";

export function normalizeSupportedLanguage(language?: string | null): SupportedLanguage {
  return language === "en" ? "en" : "ar";
}

export function languageDirection(language: SupportedLanguage) {
  return language === "ar" ? "rtl" : "ltr";
}

export function textAlignClass(language: SupportedLanguage) {
  return language === "ar" ? "text-ar" : "text-en";
}

export function localizedString(
  language: SupportedLanguage,
  values: { ar?: string | null; en?: string | null },
  fallback = ""
) {
  const primary = language === "ar" ? values.ar : values.en;
  const secondary = language === "ar" ? values.en : values.ar;
  return primary?.trim() || secondary?.trim() || fallback;
}

export function localizedJson<T extends JsonValue>(
  language: SupportedLanguage,
  values: { ar?: T; en?: T },
  fallback: T
) {
  return language === "ar"
    ? (values.ar ?? values.en ?? fallback)
    : (values.en ?? values.ar ?? fallback);
}

export function asObject(value: JsonValue | undefined): JsonObject {
  return value && !Array.isArray(value) && typeof value === "object" ? value : {};
}

export function asArray(value: JsonValue | undefined): JsonValue[] {
  return Array.isArray(value) ? value : [];
}

export function stringFrom(value: JsonValue | undefined) {
  return typeof value === "string" ? value : "";
}

// Shared by renderer settings and the interactive labels in the browser.
export function configText(config: JsonObject, ...keys: string[]) {
  for (const key of keys) {
    const value = stringFrom(config[key]).trim();
    if (value) return value;
  }
  return "";
}

export function booleanFrom(value: JsonValue | undefined, fallback = false) {
  return typeof value === "boolean" ? value : fallback;
}

export function pageTitle(page: PublicPage, language: SupportedLanguage) {
  return localizedString(language, { ar: page.titleAr, en: page.titleEn });
}

export function pagePath(
  page: Pick<PublicPage, "slugAr" | "slugEn" | "parent" | "purpose">,
  language: SupportedLanguage,
  defaultLanguage: DefaultLanguage,
  parents?: Array<Pick<PublicPage, "slugAr" | "slugEn" | "purpose">>
) {
  const prefix = language === defaultLanguage ? [] : [language];
  const pageParents = parents ?? collectParents(page.parent);
  const slugs = [...pageParents, page]
    .filter((segment) => segment.purpose !== "HOME")
    .map((segment) => {
      const localizedSlug = language === "ar" ? segment.slugAr : segment.slugEn;
      return localizedSlug?.trim() || segment.slugEn?.trim() || segment.slugAr?.trim();
    })
    .filter((segment): segment is string => Boolean(segment));
  const pathSegments = [...prefix, ...slugs];
  return pathSegments.length === 0 ? "/" : `/${pathSegments.join("/")}`;
}

export function localizedInternalPath(
  path: string,
  language: SupportedLanguage,
  defaultLanguage: DefaultLanguage
) {
  if (language === defaultLanguage || /^\/(?:ar|en)(?:[/?#]|$)/.test(path)) return path;

  const suffixIndex = path.search(/[?#]/);
  const pathname = suffixIndex >= 0 ? path.slice(0, suffixIndex) : path;
  const suffix = suffixIndex >= 0 ? path.slice(suffixIndex) : "";
  return pathname === "/" ? `/${language}${suffix}` : `/${language}${pathname}${suffix}`;
}

/** Resolve only known, unprefixed CMS page URLs. Uploads and explicit locale choices stay intact. */
export function localizedCataloguePath(
  path: string,
  routes: readonly PublicCtaRoute[],
  language: SupportedLanguage,
  defaultLanguage: DefaultLanguage
) {
  const pathname = path.split(/[?#]/, 1)[0] ?? "";
  if (!pathname || /^\/(?:ar|en)(?:\/|$)/.test(pathname)) return path;
  if (pathname === "/") return localizedInternalPath(path, language, defaultLanguage);

  // Older stored links may still contain the former English segments after Arabic slugs change.
  const match = (locale: SupportedLanguage) => {
    let parentId: string | null = null;
    for (const segment of pathname.slice(1).split("/")) {
      const page = routes.find(
        (route) =>
          route.parentId === parentId && (locale === "ar" ? route.slugAr : route.slugEn) === segment
      );
      if (!page) return null;
      parentId = page.id;
    }
    return parentId;
  };
  const parentId = match(defaultLanguage) ?? match(defaultLanguage === "ar" ? "en" : "ar");
  const localized = parentId && pagePathById(parentId, routes, language, defaultLanguage);
  return localized ? localized + path.slice(pathname.length) : path;
}

export function pagePathById(
  pageId: string,
  routes: readonly PublicCtaRoute[],
  language: SupportedLanguage,
  defaultLanguage: DefaultLanguage
): string | null {
  const routesById = new Map(routes.map((route) => [route.id, route]));
  const page = routesById.get(pageId);
  if (!page) return null;

  const parents: PublicCtaRoute[] = [];
  const visited = new Set<string>();
  let current = page;
  while (current.parentId) {
    if (visited.has(current.id)) return null;
    visited.add(current.id);

    const parent = routesById.get(current.parentId);
    if (!parent) return null;
    parents.unshift(parent);
    current = parent;
  }

  return pagePath(page, language, defaultLanguage, parents);
}

function collectParents(
  parent?:
    | (Pick<PublicPage, "slugAr" | "slugEn" | "purpose"> & { parent?: PublicPage | null })
    | null
): Array<Pick<PublicPage, "slugAr" | "slugEn" | "purpose">> {
  if (!parent) return [];
  return [...collectParents(parent.parent), parent];
}

export function defaultLanguageFromEnv(): DefaultLanguage {
  return process.env.DEFAULT_LANGUAGE === "en" ? "en" : "ar";
}
