import type { MetadataRoute } from "next";

// Staff-only routes never belong in search engines or public route catalogues.
export default function sitemap(): MetadataRoute.Sitemap {
  return [];
}
