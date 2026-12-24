import { dirname, resolve } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { createApiProxyRewrites } from "./api-proxy-config.mjs";
import { nextBrowserSecurityHeaderRule } from "../../infrastructure/scripts/next-security-headers.mjs";

const appDirectory = dirname(fileURLToPath(import.meta.url));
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
  transpilePackages: ["@taskedin/shared-types-validation"],
  async headers() {
    return [nextBrowserSecurityHeaderRule()];
  },
  async redirects() {
    return [
      { source: "/forms/export", destination: "/forms/requests?export=csv", permanent: false },
      { source: "/odoo", destination: "/forms/odoo", permanent: false },
      { source: "/odoo/logs", destination: "/forms/odoo", permanent: false },
      { source: "/odoo/failed-queue", destination: "/forms/odoo?status=FAILED", permanent: false },
      { source: "/odoo/field-mapping", destination: "/forms/odoo/settings", permanent: false },
      { source: "/odoo/settings", destination: "/forms/odoo/settings", permanent: false },
      { source: "/pages/popups/:path*", destination: "/popups/:path*", permanent: false },
      { source: "/forms/popup-leads/:path*", destination: "/popups/leads/:path*", permanent: false }
    ];
  },
  async rewrites() {
    return createApiProxyRewrites(process.env.API_PROXY_TARGET, process.env.MEDIA_PROXY_TARGET);
  },
  turbopack: {
    root: resolve(appDirectory, "../..")
  }
};

export default nextConfig;
