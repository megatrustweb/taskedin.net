import { Inject, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { createHmac, randomUUID } from "node:crypto";
import { type PublicContentChange } from "@taskedin/shared-types-validation";
import { PrismaService } from "../../database/prisma.service.js";
import { PublicReadCacheService, PUBLIC_BOOTSTRAP_CACHE_KEY } from "./public-read-cache.service.js";
import { type RouteSnapshot } from "./public-content-mutation.js";

@Injectable()
export class PublicContentInvalidationService {
  private readonly logger = new Logger(PublicContentInvalidationService.name);
  constructor(
    @Inject(ConfigService) private readonly config: ConfigService,
    @Inject(PublicReadCacheService) private readonly cache: PublicReadCacheService,
    @Inject(PrismaService) private readonly prisma: PrismaService
  ) {}
  get enabled() {
    return this.config.get<string>("PUBLIC_REVALIDATION_ENABLED") === "true";
  }
  async snapshot(popupId?: string): Promise<RouteSnapshot> {
    const [settings, pages, popup] = await Promise.all([
      this.prisma.siteSettings.findUnique({
        where: { singletonKey: "site" },
        select: { defaultLanguage: true }
      }),
      this.prisma.page.findMany({
        select: {
          id: true,
          parentId: true,
          purpose: true,
          status: true,
          slugAr: true,
          slugEn: true,
          widgets: { select: { status: true, widgetDefinition: { select: { key: true } } } }
        },
        orderBy: [{ ordering: "asc" }, { id: "asc" }]
      }),
      popupId
        ? this.prisma.popupCampaign.findUnique({
            where: { id: popupId, status: "ACTIVE" },
            select: {
              targetMode: true,
              priority: true,
              publicRevision: true,
              targetPages: { select: { pageId: true } }
            }
          })
        : undefined
    ]);
    return { defaultLanguage: settings?.defaultLanguage === "EN" ? "en" : "ar", pages, popup };
  }
  async fallback(scope: PublicContentChange["scope"]) {
    await this.deliver({
      version: 1,
      id: randomUUID(),
      occurredAt: new Date().toISOString(),
      scope,
      pageIds: [],
      paths: [],
      collections: [],
      shellScopes: [],
      routesChanged: true,
      structural: true,
      structuralReason: "mapping-failed"
    });
  }
  async deliver(event: PublicContentChange, fetcher: typeof fetch = fetch): Promise<void> {
    if (event.scope !== "popups" || event.structural)
      this.cache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    try {
      const body = JSON.stringify(event);
      if (Buffer.byteLength(body) > 16384) throw new Error("BODY_LIMIT");
      const timestamp = String(Date.now());
      const secret = this.config.get<string>("PUBLIC_REVALIDATION_HMAC_SECRET") ?? "";
      const signature = createHmac("sha256", secret)
        .update(timestamp + "." + body)
        .digest("hex");
      const response = await fetcher(this.config.get<string>("PUBLIC_REVALIDATION_INTERNAL_URL")!, {
        method: "POST",
        body,
        redirect: "manual",
        signal: AbortSignal.timeout(1500),
        headers: {
          "content-type": "application/json",
          "x-taskedin-revalidate-time": timestamp,
          "x-taskedin-revalidate-signature": signature
        }
      });
      await response.body?.cancel();
      if (!response.ok) throw new Error("DELIVERY_FAILED");
    } catch {
      this.logger.warn({
        code: "PUBLIC_INVALIDATION_DELIVERY_FAILED",
        id: event.id,
        scope: event.scope
      });
    }
  }
}
