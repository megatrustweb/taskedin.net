import { describe, expect, it } from "vitest";
import {
  classifyPublicMutation,
  mapPublicMutation,
  type RouteSnapshot
} from "./public-content-mutation.js";
const id = "35511513-b33f-43ee-96fc-f22cadfd2b16",
  child = "45511513-b33f-43ee-96fc-f22cadfd2b16";
const snapshot: RouteSnapshot = {
  defaultLanguage: "ar",
  pages: [
    {
      id,
      parentId: null,
      purpose: "FEATURE_DETAIL",
      status: "PUBLISHED",
      slugAr: "old",
      slugEn: "old",
      widgets: []
    },
    {
      id: child,
      parentId: id,
      purpose: "CUSTOM",
      status: "PUBLISHED",
      slugAr: "child",
      slugEn: "child",
      widgets: []
    }
  ]
};
describe("CMS transport mutation mapping", () => {
  it.each(["feature_listing", "cards_grid"])(
    "invalidates standalone categories after removing a %s card",
    (key) => {
      const scope = classifyPublicMutation("PATCH", "/cms/pages/" + id + "/sections/section")!;
      const owner = {
        ...snapshot.pages[0]!,
        purpose: "HOME",
        widgets: [{ widgetDefinition: { key } }]
      };
      const before = { ...snapshot, pages: [owner] };
      const after = { ...snapshot, pages: [{ ...owner, widgets: [] }] };
      expect(mapPublicMutation(scope, before, after, { id }).collections).toContain("features");
    }
  );

  it("invalidates routes and collections after a confirmed cascade only", () => {
    expect(classifyPublicMutation("POST", "/api/v1/cms/deletions/preview")).toBeNull();
    const scope = classifyPublicMutation("POST", "/api/v1/cms/deletions/confirm")!;
    const event = mapPublicMutation(scope, snapshot, { ...snapshot, pages: [] }, {});
    expect(event.pageIds).toEqual(expect.arrayContaining([id, child]));
    expect(event.collections).toEqual(expect.arrayContaining(["features", "blog"]));
    expect(event.routesChanged).toBe(true);
    const category = "cd365be1-f222-446c-a71c-4a555c670153";
    const move = mapPublicMutation(
      scope,
      snapshot,
      snapshot,
      {},
      { id: category, kind: "featureCategory" },
      { id: category }
    );
    expect(move.pageIds).toEqual([]);
  });
  it("recognizes the API's case-insensitive static route segments", () => {
    expect(
      classifyPublicMutation("PATCH", "/API/V1/CMS/PAGES/" + id + "/SECTIONS/one")
    ).toMatchObject({ scope: "pages", routesChanged: false });
  });
  it("normalizes accepted UUID casing and keeps a section result out of page owners", () => {
    const event = mapPublicMutation(
      classifyPublicMutation("PATCH", "/cms/pages/" + id + "/sections/one")!,
      snapshot,
      snapshot,
      { id: id.toUpperCase() },
      {},
      { id: child }
    );
    expect(event.pageIds).toEqual([id]);
    expect(event.paths).toEqual(["/old", "/en/old"]);
  });
  it("prioritizes changed page paths and Home/list owners without global eviction for a large blog", () => {
    const posts = Array.from({ length: 101 }, (_, index) => ({
      ...snapshot.pages[0]!,
      id: index === 100 ? id : `post-${index}`,
      purpose: "BLOG_POST",
      slugAr: `post-${index}`,
      slugEn: `post-${index}`
    }));
    const owner = {
      ...snapshot.pages[0]!,
      id: "home",
      purpose: "HOME",
      widgets: [{ widgetDefinition: { key: "blog_listing" } }]
    };
    const index = {
      ...owner,
      id: "index",
      purpose: "BLOG_INDEX",
      slugAr: "blogs",
      slugEn: "blogs"
    };
    const many = { ...snapshot, pages: [...posts, owner, index] };
    const event = mapPublicMutation(
      classifyPublicMutation("PATCH", "/cms/pages/" + id)!,
      many,
      many,
      { id }
    );
    expect(event.structural).toBe(false);
    expect(event.paths.slice(0, 2)).toEqual(["/post-100", "/en/post-100"]);
    expect(event.paths.slice(0, 6)).toEqual(
      expect.arrayContaining(["/", "/en", "/blogs", "/en/blogs"])
    );
  });
  it("does not invalidate descendant pages or unrelated collections for section-only changes", () => {
    const event = mapPublicMutation(
      classifyPublicMutation("PATCH", "/cms/pages/" + id + "/sections/one")!,
      snapshot,
      snapshot,
      { id }
    );
    expect(event.pageIds).toEqual([id]);
    expect(event.paths).not.toContain("/old/child");
    expect(event.collections).toEqual([]);
  });
  it("keeps large shell/media changes on dependency tags and bounds only their warm paths", () => {
    const many = {
      ...snapshot,
      pages: Array.from({ length: 101 }, (_, i) => ({
        ...snapshot.pages[0]!,
        id: `page-${i}`,
        purpose: "BLOG_POST",
        slugAr: `page-${i}`,
        slugEn: `page-${i}`
      }))
    };
    for (const path of ["/media/" + id, "/navigation/items/" + id, "/content/blog-posts/" + id]) {
      const event = mapPublicMutation(classifyPublicMutation("PATCH", path)!, many, many, {});
      expect(event.structural).toBe(false);
      expect(event.paths).toHaveLength(12);
    }
  });
  it.each([
    "/cms/templates/id",
    "/cms/blocks/id",
    "/auth/profile",
    "/staff/id",
    "/public/forms/service-request",
    "/cms/popups/check-target-conflicts",
    "/cms/popups/types/OFFER",
    "/cms/popups/id/duplicate",
    "/cms/popups",
    "/media/folders/id"
  ])("excludes non-public changes %s", (path) =>
    expect(classifyPublicMutation("PATCH", path)).toBeNull()
  );
  it("includes both languages for former and current targets only", () => {
    const scope = classifyPublicMutation("PATCH", "/cms/popups/" + id)!;
    const popup = {
      targetMode: "SELECTED_PAGES" as const,
      targetPages: [{ pageId: id }],
      priority: 1,
      publicRevision: 1
    };
    const before = { ...snapshot, popup };
    const disabled = mapPublicMutation(scope, before, { ...snapshot, popup: null }, { id });
    expect(disabled.pageIds).toEqual([id]);
    expect(disabled.paths).toEqual(["/old", "/en/old"]);
    const updated = mapPublicMutation(
      scope,
      before,
      { ...snapshot, popup: { ...popup, targetPages: [{ pageId: child }] } },
      { id }
    );
    expect(updated.pageIds).toEqual([id, child]);
    expect(updated.paths).toEqual(["/old", "/en/old", "/old/child", "/en/old/child"]);
    const global = mapPublicMutation(
      scope,
      before,
      { ...snapshot, popup: { ...popup, targetMode: "ALL_PAGES" } },
      { id }
    );
    expect(global.pageIds).toEqual([]);
    expect(global.structural).toBe(false);
  });
  it.each(["GET", "HEAD"])("excludes reads %s", (method) =>
    expect(classifyPublicMutation(method, "/cms/pages")).toBeNull()
  );
  it("invalidates old/new paths and descendants after slug/parent changes", () => {
    const after = {
      ...snapshot,
      pages: snapshot.pages.map((p) => (p.id === id ? { ...p, slugAr: "new", slugEn: "new" } : p))
    };
    const event = mapPublicMutation(
      classifyPublicMutation("PATCH", "/cms/pages/" + id)!,
      snapshot,
      after,
      { id }
    );
    expect(event.paths).toEqual(
      expect.arrayContaining(["/old", "/en/old", "/old/child", "/new", "/en/new", "/new/child"])
    );
    expect(event.routesChanged).toBe(true);
    expect(event.structural).toBe(false);
    expect(event.collections).toContain("features");
  });
  it("maps unpublish using before routes and does not require still-published paths", () => {
    const event = mapPublicMutation(
      classifyPublicMutation("POST", "/cms/pages/" + id + "/unpublish")!,
      snapshot,
      { ...snapshot, pages: [] },
      { id }
    );
    expect(event.paths).toContain("/old/child");
  });
  it("keeps section content invalidation scoped and uses explicit default-language fallback", () => {
    const scope = classifyPublicMutation("PATCH", "/cms/pages/" + id + "/sections/x")!;
    expect(mapPublicMutation(scope, snapshot, snapshot, { id }).routesChanged).toBe(false);
    const event = mapPublicMutation(
      classifyPublicMutation("PATCH", "/settings/site")!,
      snapshot,
      { ...snapshot, defaultLanguage: "en" },
      {}
    );
    expect(event.structuralReason).toBe("default-language");
  });
  it("invalidates navigation icons when Feature records change", () => {
    expect(classifyPublicMutation("PATCH", "/content/features/" + id)?.shellScopes).toEqual([
      "navigation"
    ]);
    expect(
      classifyPublicMutation("PATCH", "/content/feature-categories/" + id)?.shellScopes
    ).toEqual([]);
  });
  it.each([
    "blog-posts",
    "blog-categories",
    "blog-tags",
    "features",
    "faqs",
    "onboarding-videos",
    "pricing-plans"
  ])("maps actual collection %s", (name) =>
    expect(classifyPublicMutation("PATCH", "/content/" + name + "/" + id)?.scope).toBe(
      "collections"
    )
  );
});
