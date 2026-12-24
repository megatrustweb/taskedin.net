import { expect, test } from "@playwright/test";
import { pagePath } from "../../apps/public-website/src/lib/i18n";
import type {
  PublicBlogEnvelope,
  PublicBlogPost,
  PublicPageResponse
} from "../../apps/public-website/src/lib/types";

function rank(current: PublicBlogPost, articles: PublicBlogPost[]) {
  const tags = new Set(current.tags?.map(({ tag }) => tag.id));
  return articles
    .filter((item) => item.pageId !== current.pageId)
    .map((item) => {
      const category = current.category && item.category?.id === current.category.id ? 1 : 0;
      const shared = item.tags?.filter(({ tag }) => tags.has(tag.id)).length ?? 0;
      return { item, both: Number(category && shared > 0), score: category + shared };
    })
    .sort(
      (left, right) =>
        right.both - left.both ||
        right.score - left.score ||
        (right.item.publishedAt ?? "").localeCompare(left.item.publishedAt ?? "") ||
        left.item.id.localeCompare(right.item.id)
    )
    .slice(0, 3)
    .map(({ item }) => item.id);
}

test.use({ javaScriptEnabled: false, reducedMotion: "reduce" });

for (const language of ["ar", "en"] as const) {
  test(`${language} related articles match published topics and render without JavaScript`, async ({
    page,
    request
  }) => {
    test.setTimeout(90_000);
    const [home, collection] = await Promise.all([
      request.get("/api/v1/public/page-by-path", { params: { path: "/" } }),
      request.get("/api/v1/public/blog", { params: { language, pageSize: 24, featuredLimit: 0 } })
    ]);
    expect(home.status(), "public routing metadata").toBe(200);
    expect(collection.status(), "public Blog catalogue").toBe(200);
    const { defaultLanguage } = (await home.json()) as PublicPageResponse;
    const { items, pagination } = (await collection.json()) as PublicBlogEnvelope;
    const articles = items.filter((item) => item.page?.purpose === "BLOG_POST");
    const current = articles[0];
    if (!current?.page) throw new Error("Expected a published Blog Post fixture.");
    const detail = await request.get("/api/v1/public/blog", {
      params: { language, pageId: current.page.id, pageSize: 1, featuredLimit: 0, relatedLimit: 3 }
    });
    expect(detail.status(), "related article details").toBe(200);
    const article = (await detail.json()) as PublicBlogEnvelope;
    expect(article.items.map(({ id }) => id)).toEqual([current.id]);
    const related = article.relatedItems;
    if (!related) throw new Error("Missing related article projection.");
    // Only compare the full ranking when every candidate fits in one response.
    if (pagination.totalPages === 1)
      expect(related.map(({ id }) => id)).toEqual(rank(current, articles));
    else {
      expect(related.length).toBeLessThanOrEqual(3);
      expect(related.length).toBeGreaterThanOrEqual(Math.min(3, articles.length - 1));
    }
    expect(new Set(related.map((item) => item.pageId)).size).toBe(related.length);
    const path = pagePath(current.page, language, defaultLanguage);
    const response = await page.goto(path, { waitUntil: "domcontentloaded" });
    expect(response?.ok()).toBe(true);
    const section = page.locator('[data-widget-preset="blogsRelated"]');
    await expect(section).toHaveCount(related.length ? 1 : 0);
    const cards = section.locator(".blogs-index-card");
    await expect(cards).toHaveCount(related.length);
    for (const [index, item] of related.entries()) {
      expect(item).not.toHaveProperty("contentAr");
      expect(item).not.toHaveProperty("seoJson");
      if (!item.page) throw new Error("Related article has no public route.");
      const destination = pagePath(item.page, language, defaultLanguage);
      expect(destination).not.toEqual(path);
      const link = cards.nth(index).locator("h3 a");
      await expect(link).toBeVisible();
      await expect(link).toHaveAttribute("href", destination);
    }
  });
}
