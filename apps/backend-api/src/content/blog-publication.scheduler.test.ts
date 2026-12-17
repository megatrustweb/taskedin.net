import "reflect-metadata";
import { describe, expect, it, vi } from "vitest";

import type { PublicContentInvalidationService } from "../common/cache/public-content-invalidation.service.js";
import {
  PUBLIC_BOOTSTRAP_CACHE_KEY,
  type PublicReadCacheService
} from "../common/cache/public-read-cache.service.js";
import type { BlogPublicationScheduleService } from "./blog-publication-schedule.service.js";
import { BlogPublicationScheduler } from "./blog-publication.scheduler.js";

const pageId = "3f9dfbfd-2d26-4aa1-be3f-563cb2ebc2d0";
const scheduledAt = new Date("2026-12-12T09:00:00.000Z");

function harness(enabled: boolean) {
  const page = {
    id: pageId,
    parentId: null,
    purpose: "BLOG_POST",
    status: "DRAFT",
    slugAr: "مقال",
    slugEn: "article",
    widgets: []
  };
  const schedules = {
    findDueBatch: vi.fn().mockResolvedValue([{ id: "blog-id", scheduledAt }]),
    publishDue: vi.fn().mockResolvedValue(pageId)
  };
  const invalidation = {
    enabled,
    snapshot: vi
      .fn()
      .mockResolvedValueOnce({ defaultLanguage: "ar", pages: [page] })
      .mockResolvedValueOnce({ defaultLanguage: "ar", pages: [{ ...page, status: "PUBLISHED" }] }),
    deliver: vi.fn().mockResolvedValue(undefined),
    fallback: vi.fn().mockResolvedValue(undefined)
  };
  const cache = { invalidate: vi.fn() };
  const scheduler = new BlogPublicationScheduler(
    schedules as unknown as BlogPublicationScheduleService,
    invalidation as unknown as PublicContentInvalidationService,
    cache as unknown as PublicReadCacheService
  );
  return { scheduler, schedules, invalidation, cache };
}

describe("scheduled Blog publication polling", () => {
  it("invalidates the public route and Blog collection after publication", async () => {
    const { scheduler, invalidation, cache } = harness(true);
    await scheduler.pollOnce();

    expect(invalidation.deliver).toHaveBeenCalledWith(
      expect.objectContaining({
        pageIds: [pageId],
        paths: ["/مقال", "/en/article"],
        scope: "pages",
        routesChanged: true,
        collections: ["blog"]
      })
    );
    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
  });

  it("invalidates the process cache when the revalidation webhook is disabled", async () => {
    const { scheduler, invalidation, cache } = harness(false);
    await scheduler.pollOnce();

    expect(cache.invalidate).toHaveBeenCalledWith(PUBLIC_BOOTSTRAP_CACHE_KEY);
    expect(invalidation.deliver).not.toHaveBeenCalled();
  });

  it("does not invalidate the public cache when a candidate is stale", async () => {
    const { scheduler, schedules, invalidation, cache } = harness(true);
    schedules.publishDue.mockResolvedValue(null);
    await scheduler.pollOnce();

    expect(cache.invalidate).not.toHaveBeenCalled();
    expect(invalidation.deliver).not.toHaveBeenCalled();
  });
});
