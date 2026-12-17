import type { PublicPageTreeEntry } from "./public-page-tree.ts";
import { publishedPath } from "./published-path.ts";
import { siteRobotsRules } from "./site-config.ts";

type Options = {
  defaultLanguage: "en" | "ar";
  landingPageId?: string | null;
  robotsTxt?: string | null;
};

function decode(text: string) {
  try {
    return decodeURI(text);
  } catch {
    return text;
  }
}

// Robots rules match path prefixes, with * wildcards and optional terminal $.
// Do not compile operator-supplied rules into regular expressions.
export function excludedByRule(path: string, rule: string) {
  const exact = rule.endsWith("$");
  const segments = decode(exact ? rule.slice(0, -1) : rule).split("*");
  const prefix = segments.shift()!;
  if (!path.startsWith(prefix)) return false;
  if (!segments.length) return !exact || path === prefix;
  const suffix = exact ? segments.pop()! : "";
  if (!path.endsWith(suffix)) return false;
  let cursor = prefix.length;
  for (const part of segments) {
    const found = path.indexOf(part, cursor);
    if (found < 0) return false;
    cursor = found + part.length;
  }
  return cursor <= path.length - suffix.length;
}

export function discoveryPaths(pages: readonly PublicPageTreeEntry[], options: Options) {
  const entries: {
    page: PublicPageTreeEntry;
    language: "ar" | "en";
    path: string;
    alternates: Record<string, string>;
  }[] = [];
  const byId = new Map(pages.map((page) => [page.id, page]));
  const seen = new Set<string>();
  const landing = options.landingPageId ? byId.get(options.landingPageId) : null;
  const excluded = siteRobotsRules(options.robotsTxt).disallow;
  for (const page of pages) {
    if (!page.indexable) continue;
    const alternates: Record<string, string> = {};
    for (const language of ["ar", "en"] as const) {
      if (
        page.purpose === "HOME" &&
        landing &&
        landing.purpose !== "HOME" &&
        publishedPath(landing, byId, language, options.defaultLanguage)
      )
        continue;
      const path = publishedPath(page, byId, language, options.defaultLanguage);
      if (!path || seen.has(path) || excluded.some((rule) => excludedByRule(path, rule))) continue;
      seen.add(path);
      alternates[language] = path;
      entries.push({ page, language, path, alternates });
    }
    if (alternates[options.defaultLanguage])
      alternates["x-default"] = alternates[options.defaultLanguage]!;
  }
  return entries;
}
