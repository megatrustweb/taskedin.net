import type { PageRow, ReferenceSubject } from "./deletion-subject.js";
import type { DeletionSubjectDto } from "./deletion.dto.js";

interface Alias {
  aliasPageId: string | null;
  sourcePath: string;
}

function canonical(path: string) {
  try {
    return decodeURIComponent(path).normalize("NFC").toLowerCase().replace(/\/+$/u, "") || "/";
  } catch {
    return path;
  }
}

export function pagePaths(
  pages: PageRow[],
  ids: Set<string>,
  aliases: Alias[],
  defaultLanguage: "ar" | "en"
) {
  const paths = new Set<string>();
  const byId = new Map(pages.map((page) => [page.id, page]));
  for (const id of ids) {
    for (const language of ["ar", "en"] as const) {
      let page = byId.get(id);
      if (!page || page.purpose === "NOT_FOUND") continue;
      const segments: string[] = [];
      const visited = new Set<string>();
      while (page && page.purpose !== "HOME") {
        if (visited.has(page.id)) break;
        visited.add(page.id);
        const slug = language === "ar" ? page.slugAr : page.slugEn;
        if (!slug) break;
        segments.unshift(slug);
        page = page.parentId ? byId.get(page.parentId) : undefined;
      }
      if (page && page.purpose !== "HOME") continue;
      const path = "/" + segments.join("/");
      if (language === defaultLanguage) paths.add(canonical(path));
      paths.add(canonical("/" + language + path));
    }
  }
  for (const alias of aliases) {
    if (alias.aliasPageId && ids.has(alias.aliasPageId))
      paths.add(canonical(alias.sourcePath.split(/[?#]/u)[0]!));
  }
  return paths;
}

export function referenceMatcher(
  request: DeletionSubjectDto,
  subject: ReferenceSubject,
  aliases: Alias[],
  settings: { siteUrl: string | null; defaultLanguage: string } | null,
  presentations: string[]
) {
  const lang = settings?.defaultLanguage === "EN" ? "en" : "ar";
  const paths = pagePaths(subject.allPages, subject.pageIds, aliases, lang);
  const indexPurpose = request.kind === "featureCategory" ? "FEATURES_INDEX" : "BLOG_INDEX";
  const indexIds = new Set(
    subject.allPages.filter((page) => page.purpose === indexPurpose).map((page) => page.id)
  );
  const indexPaths = subject.taxonomy
    ? pagePaths(subject.allPages, indexIds, aliases, lang)
    : new Set<string>();
  const itemIds = new Set([
    ...subject.pageIds,
    ...subject.features.map((f) => f.id),
    ...subject.posts.map((p) => p.id),
    ...presentations
  ]);
  let siteOrigin: string | undefined;
  try {
    if (settings?.siteUrl) siteOrigin = new URL(settings.siteUrl).origin;
  } catch {
    /* Relative destinations still resolve. */
  }

  return (...values: unknown[]) => {
    let taxonomy = false,
      item = false;
    function url(value: string) {
      if (!/^(?:\/|https?:\/\/)/iu.test(value)) return;
      try {
        const address = new URL(value, siteOrigin ?? "https://cms.invalid");
        if (address.origin !== (siteOrigin ?? "https://cms.invalid")) return;
        const path = canonical(address.pathname);
        if (paths.has(path)) item = true;
        if (subject.taxonomy && indexPaths.has(path)) {
          const key = request.kind === "blogTag" ? "tag" : "category";
          const candidates = [subject.taxonomy.slugAr, subject.taxonomy.slugEn, request.id];
          if (address.searchParams.getAll(key).some((v) => candidates.includes(v))) taxonomy = true;
        }
      } catch {
        /* Invalid strings are not routable. */
      }
    }
    const stack = [...values];
    while (stack.length && !(taxonomy && item)) {
      const value = stack.pop();
      if (value && typeof value === "object") {
        for (const child of Object.values(value)) stack.push(child);
      } else if (typeof value === "string" && value) {
        if (value === request.id && subject.taxonomy) taxonomy = true;
        if (itemIds.has(value)) item = true;
        const text = value.trim();
        url(text);
        if (text.includes("/")) {
          // CMS rich text and managed Markdown links, never rendered as markup here.
          for (const match of text.matchAll(/(?:\bhref\s*=\s*["']|\]\()([^"'\s)<>]+)/giu)) {
            url(match[1]!.replaceAll("&amp;", "&"));
          }
        }
      }
    }
    return { taxonomy, item };
  };
}
