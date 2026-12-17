import { randomUUID } from "node:crypto";
import {
  publicContentChangeSchema,
  isCanonicalPublicContentPath,
  type PublicContentChange
} from "@taskedin/shared-types-validation";
import { pageTreeLocaleAvailability } from "../../public/public-page-tree.js";
import { isRouteReachablePage } from "../../public/public-route-reachability.js";

type Collection = PublicContentChange["collections"][number];
export interface MutationScope {
  scope: PublicContentChange["scope"];
  collections: Collection[];
  shellScopes: PublicContentChange["shellScopes"];
  routesChanged: boolean;
}
export interface RouteRow {
  id: string;
  parentId: string | null;
  purpose: string;
  status: string;
  slugAr: string;
  slugEn: string;
  widgets: { status?: string; widgetDefinition: { key: string } }[];
}
export interface RouteSnapshot {
  defaultLanguage: "ar" | "en";
  pages: RouteRow[];
  // Undefined means no scope information. Null means the campaign is not live.
  popup?: {
    targetMode: "ALL_PAGES" | "SELECTED_PAGES";
    targetPages: { pageId: string }[];
    publicRevision: number;
    priority: number;
  } | null;
}
const collections: Record<string, Collection> = {
  features: "features",
  "feature-categories": "features",
  "blog-posts": "blog",
  "blog-categories": "blog",
  "blog-tags": "blog",
  faqs: "faqs",
  "faq-categories": "faqs",
  "onboarding-videos": "onboarding",
  "onboarding-categories": "onboarding",
  "pricing-plans": "pricing",
  "pricing-modules": "pricing",
  "pricing-comparison-rows": "pricing"
};
const widgetCollections: Record<string, Collection> = {
  feature_listing: "features",
  cards_grid: "features",
  blog_listing: "blog",
  faq_accordion: "faqs",
  onboarding_videos: "onboarding",
  comparison_table: "pricing",
  pricing_plans: "pricing",
  pricing_teaser: "pricing",
  service_request_form: "requestTypes"
};
export function classifyPublicMutation(method: string, path: string): MutationScope | null {
  if (!["POST", "PATCH", "PUT", "DELETE"].includes(method)) return null;
  const parts = path
    .replace(/^\/api\/v1(?=\/)/i, "")
    .split("/")
    .map((part) => part.toLowerCase())
    .filter(Boolean);
  const base = {
    collections: [] as Collection[],
    shellScopes: [] as PublicContentChange["shellScopes"],
    routesChanged: false
  };
  if (parts[0] === "cms" && parts[1] === "deletions" && parts[2] === "confirm")
    return { ...base, scope: "pages", routesChanged: true, collections: ["blog", "features"] };
  if (parts[0] === "cms" && parts[1] === "pages")
    return {
      ...base,
      scope: "pages",
      routesChanged: !parts.includes("sections") && !parts.includes("apply-template")
    };
  if (parts[0] === "cms" && parts[1] === "popups") {
    // Creates and copies are drafts, and deletion is restricted to inactive campaigns.
    if (
      !parts[2] ||
      parts[2] === "types" ||
      parts[2] === "check-target-conflicts" ||
      parts[3] === "duplicate" ||
      method === "DELETE"
    )
      return null;
    return { ...base, scope: "popups" };
  }
  if (parts[0] === "content" && collections[parts[1] ?? ""])
    return {
      ...base,
      scope: "collections",
      collections: [collections[parts[1]!]!],
      shellScopes: parts[1] === "features" ? ["navigation"] : []
    };
  if (parts[0] === "forms" && parts[1] === "request-types")
    return { ...base, scope: "collections", collections: ["requestTypes"] };
  if (parts.join("/") === "system/security/policy")
    return { ...base, scope: "settings", shellScopes: ["settings"] };
  if (parts[0] === "settings")
    return {
      ...base,
      scope: "settings",
      shellScopes: [parts[1] === "branding" ? "branding" : "settings"]
    };
  if (parts[0] === "navigation" || parts[0] === "footer")
    return { ...base, scope: parts[0], shellScopes: [parts[0]] };
  if (parts[0] === "media" && parts[1] !== "folders") return { ...base, scope: "media" };
  return null;
}
function publicRoutes(snapshot: RouteSnapshot): Map<string, string[]> {
  const pages = snapshot.pages.filter((p) => p.status === "PUBLISHED" && p.purpose !== "NOT_FOUND");
  const byId = new Map(pages.map((p) => [p.id, p]));
  const routes = new Map<string, string[]>();
  for (const page of pages) {
    if (!isRouteReachablePage(page, byId)) continue;
    const availability = pageTreeLocaleAvailability(page, byId);
    const paths: string[] = [];
    for (const language of ["ar", "en"] as const) {
      if (!availability[language]) continue;
      const slugs: string[] = [];
      let node: RouteRow | undefined = page;
      if (page.purpose !== "HOME")
        while (node) {
          slugs.unshift(language === "ar" ? node.slugAr : node.slugEn);
          node = node.parentId ? byId.get(node.parentId) : undefined;
        }
      const path =
        "/" + [...(language === snapshot.defaultLanguage ? [] : [language]), ...slugs].join("/");
      if (isCanonicalPublicContentPath(path)) paths.push(path);
    }
    routes.set(page.id, paths);
  }
  return routes;
}
export function mapPublicMutation(
  scope: MutationScope,
  before: RouteSnapshot,
  after: RouteSnapshot,
  params: Record<string, unknown>,
  body: Record<string, unknown> = {},
  result: unknown = {}
): PublicContentChange {
  const ids = new Set<string>();
  const taxonomy =
    scope.scope === "pages" &&
    ["featureCategory", "blogCategory", "blogTag"].includes(String(body.kind));
  const values = [
    params.id,
    ...(Array.isArray(body.ids) ? body.ids : []),
    ...(!taxonomy && !params.id && !Array.isArray(body.ids)
      ? [(result as { id?: unknown } | null)?.id]
      : [])
  ];
  for (const value of values)
    if (typeof value === "string" && /^[a-f0-9-]{36}$/i.test(value)) ids.add(value.toLowerCase());
  if (scope.scope === "pages" && scope.routesChanged) {
    // Taxonomy cascade may remove several routes. Include the entire removed
    // set in the existing bounded invalidation mechanism.
    const remaining = new Set(after.pages.map((page) => page.id));
    for (const page of before.pages) if (!remaining.has(page.id)) ids.add(page.id);
  }
  const pages = [...before.pages, ...after.pages];
  if (scope.scope === "pages" && scope.routesChanged) {
    let added = true;
    while (added) {
      added = false;
      for (const p of pages)
        if (p.parentId && ids.has(p.parentId) && !ids.has(p.id)) {
          ids.add(p.id);
          added = true;
        }
    }
  }
  const affectedCollections = new Set(scope.collections);
  if (scope.scope === "pages")
    for (const p of pages)
      if (ids.has(p.id)) {
        // A published card can expose the first public use of a category,
        // even before that category has any published Feature members.
        if (
          p.widgets.some((widget) => widgetCollections[widget.widgetDefinition.key] === "features")
        ) {
          affectedCollections.add("features");
        }
        if (!scope.routesChanged) continue;
        if (p.purpose === "FEATURE_DETAIL" || p.purpose === "FEATURES_INDEX")
          affectedCollections.add("features");
        if (p.purpose === "BLOG_POST") affectedCollections.add("blog");
      }
  const paths = new Set<string>();
  const changedPaths = new Set<string>();
  const beforeRoutes = publicRoutes(before),
    afterRoutes = publicRoutes(after);
  let scopedPopup = false;
  if (scope.scope === "popups") {
    ids.clear();
    const targets = [before.popup, after.popup];
    // Include pages that just lost a campaign, even after deactivation or retargeting.
    if (targets.every((t) => t !== undefined && t?.targetMode !== "ALL_PAGES")) {
      for (const campaign of targets) {
        for (const target of campaign?.targetPages ?? []) ids.add(target.pageId);
      }
      scopedPopup = ids.size > 0;
    }
  }
  const allShell =
    scope.shellScopes.length > 0 ||
    scope.scope === "media" ||
    (scope.scope === "popups" && !scopedPopup);
  if (scope.scope === "pages" || scopedPopup)
    for (const id of ids)
      for (const path of [...(beforeRoutes.get(id) ?? []), ...(afterRoutes.get(id) ?? [])])
        changedPaths.add(path);
  const priority = (purpose: string) =>
    purpose === "HOME"
      ? 0
      : ["PRICING", "FEATURES_INDEX", "BLOG_INDEX"].includes(purpose)
        ? 1
        : ["FEATURE_DETAIL", "BLOG_POST"].includes(purpose)
          ? 2
          : 3;
  pages.sort((left, right) => priority(left.purpose) - priority(right.purpose));
  // Route metadata is embedded in every page response; warm only changed pages and owners.
  for (const p of pages) {
    const owner =
      p.widgets.some(
        (w) =>
          (!w.status || w.status === "ACTIVE") &&
          affectedCollections.has(widgetCollections[w.widgetDefinition.key]!)
      ) ||
      (p.purpose === "BLOG_POST" && affectedCollections.has("blog"));
    if (owner || allShell) {
      for (const path of [...(beforeRoutes.get(p.id) ?? []), ...(afterRoutes.get(p.id) ?? [])])
        paths.add(path);
    }
  }
  // Shell/collection/media tags cover all their readers. Paths only select bounded warming.
  const eventPaths = [...new Set([...changedPaths, ...[...paths].slice(0, 12)])];
  const structuralReason =
    before.defaultLanguage !== after.defaultLanguage
      ? "default-language"
      : (scope.scope === "pages" || scopedPopup) && (changedPaths.size > 100 || ids.size > 100)
        ? "route-set-overflow"
        : undefined;
  const event = publicContentChangeSchema.parse({
    version: 1,
    id: randomUUID(),
    occurredAt: new Date().toISOString(),
    ...scope,
    pageIds: scope.scope === "pages" || scopedPopup ? [...ids].slice(0, 100) : [],
    paths: eventPaths.slice(0, 100),
    collections: [...affectedCollections],
    structural: Boolean(structuralReason),
    ...(structuralReason ? { structuralReason } : {})
  });
  if (scope.scope === "pages" && pages.some((p) => ids.has(p.id) && p.purpose === "NOT_FOUND"))
    event.routesChanged = true;
  if (event.paths.length > changedPaths.size)
    while (
      event.paths.length > changedPaths.size &&
      Buffer.byteLength(JSON.stringify(event)) > 16384
    )
      event.paths.pop();
  if (Buffer.byteLength(JSON.stringify(event)) > 16384)
    return {
      ...event,
      pageIds: [],
      paths: [],
      structural: true,
      structuralReason: "route-set-overflow"
    };
  return event;
}
