import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createSameOriginProxyRewrites } from "../../infrastructure/scripts/same-origin-proxy-config.mjs";
import { nextBrowserSecurityHeaderRule } from "../../infrastructure/scripts/next-security-headers.mjs";

const appDirectory = dirname(fileURLToPath(import.meta.url));
// Only revision aliases for local library rasters enter the image cache.
const mediaKey = [8, 4, 4, 4, 12].map((length) => "[a-f0-9]".repeat(length)).join("-");
const allowedDevOrigins = [
  ...new Set(
    (process.env.NEXT_ALLOWED_DEV_ORIGINS ?? "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  )
];

/** @type {import("next").NextConfig} */
const nextConfig = {
  ...(allowedDevOrigins.length > 0 ? { allowedDevOrigins } : {}),
  poweredByHeader: false,
  images: {
    localPatterns: [
      { pathname: "/brand/taskedin-favicon.png", search: "" },
      { pathname: "/uploads/public-design/*", search: "" },
      { pathname: "/uploads/public-design/*/*", search: "" },
      { pathname: `/uploads/media/${mediaKey}/v-+([0-9]).@(png|jpg|jpeg|webp|avif)`, search: "" }
    ],
    formats: ["image/webp"],
    maximumRedirects: 0,
    maximumDiskCacheSize: 48 * 1024 * 1024,
    maximumResponseBody: 25 * 1024 * 1024
  },
  async headers() {
    return [
      nextBrowserSecurityHeaderRule(),
      {
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=31536000, immutable"
          }
        ],
        source: "/_taskedin/styles/:path*"
      }
    ];
  },
  async rewrites() {
    // Optimizer reads run inside Next, without passing through the public gateway.
    const apiProxyTarget = process.env.API_PROXY_TARGET;
    const mediaProxyTarget =
      process.env.MEDIA_PROXY_TARGET ||
      (apiProxyTarget ? new URL("/uploads", apiProxyTarget).href : undefined);
    return createSameOriginProxyRewrites({
      apiProxyTarget,
      mediaProxyTarget
    });
  },
  turbopack: {
    root: resolve(appDirectory, "../..")
  }
};

export default nextConfig;
