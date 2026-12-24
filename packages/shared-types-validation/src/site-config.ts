import { z } from "zod";
import { publicHttpUrlSchema, publicInternalUrlSchema } from "./public-url.ts";

export * from "./maintenance-block.ts";

const plainText = z
  .string()
  .trim()
  .max(500)
  .regex(/^[^<>]*$/u);
const titlePattern = plainText
  .max(160)
  .refine(
    (text) =>
      !text ||
      (text.includes("{title}") &&
        !/[{}]/.test(text.replaceAll("{title}", "").replaceAll("{brand}", "")))
  );

export const siteSeoSchema = z
  .object({
    titlePatternAr: titlePattern.default(""),
    titlePatternEn: titlePattern.default(""),
    descriptionAr: plainText.default(""),
    descriptionEn: plainText.default("")
  })
  .strict();
export type SiteSeo = z.infer<typeof siteSeoSchema>;

export const taskedinSeoDefaults: SiteSeo = {
  titlePatternAr: "{title} | {brand}",
  titlePatternEn: "{title} | {brand}",
  descriptionAr:
    "نظّم مشاريع فريقك مع تاسكدين. وزّع المهام، وحدد المواعيد، ووثّق قرارات الاجتماعات وتابع التقدّم من لوحة واحدة على الويب والهاتف.",
  descriptionEn:
    "Plan projects with Taskedin. Assign tasks, set deadlines, record meeting decisions and track your team’s progress in one place on web and mobile."
};

export function resolveSiteSeo(value: unknown): SiteSeo {
  const result = siteSeoSchema.safeParse(value);
  return result.success ? result.data : siteSeoSchema.parse({});
}

export function formatSiteTitle(pattern: string, title: string, brand: string) {
  return pattern.replace(/\{(title|brand)\}/g, (_, field: string) =>
    field === "title" ? title : brand
  );
}

export const siteAnalyticsMode = z.enum(["auto", "off", "ga4", "gtm", "both"]);
export const analyticsEventGroup = z.enum(["views", "actions", "forms", "downloads", "engagement"]);
export type AnalyticsEventGroup = z.infer<typeof analyticsEventGroup>;
export const analyticsEventsSchema = z
  .array(analyticsEventGroup)
  .max(analyticsEventGroup.options.length)
  .refine((events) => new Set(events).size === events.length);

// Render label text only in metadata and plain-text samples. Public body copy
// uses the allowlisted FormattedManagedText renderer.
export function brandSummary(value?: string | null) {
  return (
    value
      ?.replace(/\[([^\]\n]+)\]\([^)\n]*\)/g, "$1")
      .replace(/\*\*([^*\n]+)\*\*|__([^_\n]+)__|\*([^*\n]+)\*/g, "$1$2$3")
      .replace(/^\s*(?:[-*]|\d+\.)\s+/gm, "")
      .replace(/\s+/g, " ")
      .trim() || undefined
  );
}
export type SiteAnalyticsMode = z.infer<typeof siteAnalyticsMode>;
export const siteGa4Id = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^G-[A-Z0-9]{4,32}$/);
export const siteGtmId = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^GTM-[A-Z0-9]{4,32}$/);
const publicAddress = publicHttpUrlSchema.refine((value) => {
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
});
export const siteAddress = publicAddress.refine((value) => !/[?#]/.test(value));

export const fixedRobotsPaths = [
  "/admin",
  "/api",
  "/preview",
  "/admin-preview",
  "/__sandbox/",
  "/_taskedin/",
  "/system-not-found"
] as const;
const crawlPath = /^\/[\p{L}\p{N}_./%*~?=&$+-]{0,240}$/u;

// Only additional disallowed paths are editable. The site owns the agent, reserved
// paths and sitemap location so settings cannot inject directives or other URLs.
export function readRobotsPaths(text?: string | null): string[] | null {
  if (!text?.trim()) return [];
  if (text.length > 8000) return null;
  const paths = new Set<string>();
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^user-agent:\s*\*$/i.test(line) || /^allow:\s*\/$/i.test(line)) continue;
    const path = line.replace(/^disallow:\s*/i, "");
    if (!crawlPath.test(path) || !publicInternalUrlSchema.safeParse(path).success) return null;
    if (!fixedRobotsPaths.some((item) => item === path)) paths.add(path);
    if (paths.size > 64) return null;
  }
  return Array.from(paths);
}

export function siteRobotsRules(text?: string | null) {
  const paths = readRobotsPaths(text) ?? [];
  return {
    userAgent: "*",
    ...(paths.includes("/") ? {} : { allow: "/" }),
    disallow: [...fixedRobotsPaths, ...paths]
  };
}

export function siteRobotsText(text?: string | null) {
  const rules = siteRobotsRules(text);
  return [
    "User-agent: *",
    ...(rules.allow ? ["Allow: /"] : []),
    ...rules.disallow.map((path) => "Disallow: " + path)
  ].join("\n");
}

export const managedLinkTypes = [
  "FREE_TRIAL",
  "SUBSCRIPTION",
  "APP_SUPPORT_FORM",
  "GOOGLE_PLAY",
  "APP_STORE",
  "OUR_PLATFORMS",
  "SOCIAL",
  "OTHER"
] as const;
export const managedLinkSchema = z
  .object({
    key: z
      .string()
      .trim()
      .regex(/^[a-zA-Z][a-zA-Z0-9_-]{0,79}$/),
    type: z.enum(managedLinkTypes),
    labelAr: plainText.nullish(),
    labelEn: plainText.nullish(),
    url: publicAddress.nullish(),
    status: z.enum(["ACTIVE", "ARCHIVED", "DRAFT"]).optional(),
    openInNewTab: z.boolean().optional(),
    visibleInAr: z.boolean().optional(),
    visibleInEn: z.boolean().optional()
  })
  .strict()
  .refine((link) => link.status !== "ACTIVE" || !!link.url, { path: ["url"] });
