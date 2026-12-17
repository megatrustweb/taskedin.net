import { z } from "zod";

const reservedPrefixes = new Set([
  "api",
  "_next",
  "_taskedin",
  "__sandbox",
  "admin-preview",
  "app-download",
  "uploads",
  "brand",
  "backgrounds",
  "system-not-found"
]);
const slug = /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*$/u;
export function isCanonicalPublicContentPath(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2048 || !value.startsWith("/")) return false;
  if (value === "/") return true;
  const parts = value.slice(1).split("/");
  const content = parts[0] === "ar" || parts[0] === "en" ? parts.slice(1) : parts;
  return (
    !reservedPrefixes.has(content[0] ?? "") &&
    parts.every((part) => part.length <= 200 && slug.test(part))
  );
}
export const publicWarmupPurposePriority = {
  HOME: 1,
  PRICING: 2,
  FEATURES: 2,
  BLOGS: 2,
  FEATURE_DETAIL: 3,
  BLOG_DETAIL: 3
} as const;
export const publicWarmupRouteSchema = z
  .object({
    path: z.string().max(2048).refine(isCanonicalPublicContentPath),
    language: z.enum(["ar", "en"]),
    purpose: z.enum(["HOME", "PRICING", "FEATURES", "BLOGS", "FEATURE_DETAIL", "BLOG_DETAIL"]),
    priority: z.union([z.literal(1), z.literal(2), z.literal(3)])
  })
  .strict()
  .refine((route) => publicWarmupPurposePriority[route.purpose] === route.priority);
export const publicWarmupManifestSchema = z
  .object({
    version: z.literal(1),
    generatedAt: z.iso.datetime().max(64),
    routes: z.array(publicWarmupRouteSchema).max(12)
  })
  .strict()
  .superRefine((value, context) => {
    const paths = new Set<string>(),
      identities = new Set<string>();
    let priority = 0;
    for (const route of value.routes) {
      const identity = route.purpose + ":" + route.language;
      if (paths.has(route.path) || identities.has(identity) || route.priority < priority) {
        context.addIssue({
          code: "custom",
          message: "Warmup routes must be unique and ordered by priority."
        });
      }
      paths.add(route.path);
      identities.add(identity);
      priority = route.priority;
    }
  });
export type PublicWarmupManifest = z.infer<typeof publicWarmupManifestSchema>;
export type PublicWarmupRoute = z.infer<typeof publicWarmupRouteSchema>;
export type PublicWarmupResult = {
  status: "warmed" | "degraded";
  succeeded: number;
  failed: Array<{ path: string; code: string }>;
  errorCode?: string;
};
