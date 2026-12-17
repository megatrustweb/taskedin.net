import type { MetadataRoute } from "next";
import { discoveryPaths } from "@taskedin/shared-types-validation";
import { getPublicBootstrap, getPublicPagesTree } from "../lib/api-client";
import { siteBaseUrl } from "../lib/seo";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const bootstrap = await getPublicBootstrap();
  const settings = bootstrap.siteSettings;
  if (settings?.sitemapEnabled === false || settings?.visitorNotice === "maintenance") return [];
  const pages = await getPublicPagesTree();
  const host = new URL(siteBaseUrl(settings?.siteUrl));
  if (!["http:", "https:"].includes(host.protocol) || host.username || host.password)
    throw new Error("Invalid public origin");
  const base = host.origin + host.pathname.replace(/\/+$/, "").replaceAll("&", "%26");
  return discoveryPaths(pages, {
    defaultLanguage: bootstrap.defaultLanguage,
    landingPageId: settings?.landingPageId,
    robotsTxt: settings?.robotsTxt
  }).map(({ page, path, alternates }) => ({
    url: base + path,
    ...(Number.isFinite(Date.parse(page.updatedAt)) && { lastModified: new Date(page.updatedAt) }),
    alternates: {
      languages: Object.fromEntries(
        Object.entries(alternates).map(([key, value]) => [key, base + value])
      )
    }
  }));
}
