import type { Language } from "./types";

export interface RoutePreviewInput {
  defaultLanguage: Language;
  slugAr?: string | null;
  slugEn?: string | null;
  parentSlugAr?: string | null;
  parentSlugEn?: string | null;
}

export interface RoutePreview {
  label: string;
  ar: string;
  en: string;
}

function clean(slug: string | null | undefined, fallback: string) {
  const value = slug?.trim().replace(/^\/+|\/+$/g, "");
  return value || fallback;
}

function pathFor(language: Language, defaultLanguage: Language, parts: string[]) {
  const prefix = language === defaultLanguage ? "" : `/${language}`;
  const path = parts.filter(Boolean).join("/");
  if (!path) {
    return prefix || "/";
  }
  return `${prefix}/${path}`;
}

export function buildRoutePreviews(input: RoutePreviewInput): RoutePreview[] {
  const parentAr = clean(input.parentSlugAr, "features");
  const parentEn = clean(input.parentSlugEn, "features");
  const pageAr = clean(input.slugAr, "about-us");
  const pageEn = clean(input.slugEn, "about-us");

  return [
    {
      label: "Home route",
      ar: pathFor("ar", input.defaultLanguage, []),
      en: pathFor("en", input.defaultLanguage, [])
    },
    {
      label: "About route",
      ar: pathFor("ar", input.defaultLanguage, [pageAr]),
      en: pathFor("en", input.defaultLanguage, [pageEn])
    },
    {
      label: "Feature child route",
      ar: pathFor("ar", input.defaultLanguage, [parentAr, "smart-dashboards"]),
      en: pathFor("en", input.defaultLanguage, [parentEn, "smart-dashboards"])
    },
    {
      label: "Blog post route",
      ar: pathFor("ar", input.defaultLanguage, ["blogs", "sample-post"]),
      en: pathFor("en", input.defaultLanguage, ["blogs", "sample-post"])
    }
  ];
}
