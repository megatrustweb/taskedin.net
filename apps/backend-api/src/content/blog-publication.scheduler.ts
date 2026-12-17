import {
  Inject,
  Injectable,
  Logger,
  type OnApplicationBootstrap,
  type OnModuleDestroy
} from "@nestjs/common";

import { PublicContentInvalidationService } from "../common/cache/public-content-invalidation.service.js";
import { mapPublicMutation } from "../common/cache/public-content-mutation.js";
import {
  PUBLIC_BOOTSTRAP_CACHE_KEY,
  PublicReadCacheService
} from "../common/cache/public-read-cache.service.js";
import {
  BlogPublicationScheduleService,
  type DueBlogPublication
} from "./blog-publication-schedule.service.js";

const pollIntervalMs = 5_000;
const batchSize = 12;

@Injectable()
export class BlogPublicationScheduler implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(BlogPublicationScheduler.name);
  private timer?: ReturnType<typeof setTimeout>;
  private running?: Promise<void>;
  private stopped = false;
  private after: DueBlogPublication | null = null;

  constructor(
    @Inject(BlogPublicationScheduleService)
    private readonly schedules: BlogPublicationScheduleService,
    @Inject(PublicContentInvalidationService)
    private readonly invalidation: PublicContentInvalidationService,
    @Inject(PublicReadCacheService)
    private readonly cache: PublicReadCacheService
  ) {}

  onApplicationBootstrap(): void {
    this.poll();
  }

  async onModuleDestroy(): Promise<void> {
    this.stopped = true;
    clearTimeout(this.timer);
    await this.running;
  }

  async pollOnce(): Promise<void> {
    const due = await this.schedules.findDueBatch(this.after, batchSize);
    // Advance even across failures so an invalid draft cannot starve later work.
    this.after = due.length === batchSize ? (due.at(-1) ?? null) : null;
    if (due.length === 0 || this.stopped) return;

    const before = this.invalidation.enabled
      ? await this.invalidation.snapshot().catch(() => null)
      : null;
    const published: string[] = [];
    for (const candidate of due) {
      if (this.stopped) break;
      try {
        const pageId = await this.schedules.publishDue(candidate);
        if (pageId) {
          published.push(pageId);
          this.cache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
        }
      } catch {
        this.logger.warn({ code: "BLOG_SCHEDULE_PUBLICATION_RETRY", blogPostId: candidate.id });
      }
    }

    if (published.length === 0 || !this.invalidation.enabled) return;
    try {
      if (!before) throw new Error("Public routes snapshot unavailable.");
      const after = await this.invalidation.snapshot();
      await this.invalidation.deliver(
        mapPublicMutation(
          { scope: "pages", collections: ["blog"], shellScopes: [], routesChanged: true },
          before,
          after,
          {},
          { ids: published }
        )
      );
    } catch {
      await this.invalidation.fallback("pages");
    }
  }

  private poll(): void {
    this.running = this.pollOnce()
      .catch(() => this.logger.warn({ code: "BLOG_SCHEDULE_POLL_RETRY" }))
      .finally(() => {
        if (this.stopped) return;
        this.timer = setTimeout(() => this.poll(), pollIntervalMs);
        this.timer.unref();
      });
  }
}
