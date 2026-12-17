import type { MetadataRoute } from "next";
import { siteRobotsRules } from "@taskedin/shared-types-validation";
import { getPublicBootstrap } from "../lib/api-client";
import { siteBaseUrl } from "../lib/seo";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await getPublicBootstrap().then(
    (result) => result.siteSettings,
    () => undefined
  );
  const host = siteBaseUrl(settings?.siteUrl);
  const rules = siteRobotsRules(
    settings?.visitorNotice === "maintenance" ? "/" : settings?.robotsTxt
  );
  return {
    rules: [rules],
    sitemap:
      settings?.sitemapEnabled === false || rules.disallow.includes("/")
        ? undefined
        : `${host}/sitemap.xml`
  };
}
