import { z } from "zod";
import { isCanonicalPublicContentPath } from "./public-warmup.ts";

export const publicCollectionNames = [
  "features",
  "blog",
  "faqs",
  "onboarding",
  "pricing",
  "requestTypes"
] as const;
const shellNames = ["branding", "navigation", "footer", "settings"] as const;
export const publicContentChangeSchema = z
  .strictObject({
    version: z.literal(1),
    id: z.uuid(),
    occurredAt: z.iso.datetime(),
    scope: z.enum([
      "pages",
      "collections",
      "settings",
      "navigation",
      "footer",
      "media",
      "redirects",
      "popups"
    ]),
    pageIds: z.array(z.uuid()).max(100),
    paths: z.array(z.string().refine(isCanonicalPublicContentPath)).max(100),
    collections: z.array(z.enum(publicCollectionNames)).max(100),
    shellScopes: z.array(z.enum(shellNames)).max(100),
    routesChanged: z.boolean().default(false),
    structural: z.boolean(),
    structuralReason: z
      .enum(["default-language", "route-set-overflow", "mapping-failed"])
      .optional()
  })
  .refine(
    (event) => event.structural === Boolean(event.structuralReason),
    "Structural invalidation requires an explicit reason"
  );
export type PublicContentChange = z.infer<typeof publicContentChangeSchema>;
export type PublicContentScope = PublicContentChange["scope"];

/** Hash bounds tag length only; the complete request URL remains the fetch cache key. */
export function publicPathTag(path: string): string {
  let hash = 14695981039346656037n;
  for (const byte of new TextEncoder().encode(path))
    hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 1099511628211n);
  return "public:path:" + hash.toString(16).padStart(16, "0");
}
const shellTags = shellNames.map((scope) => "public:shell:" + scope);
export function publicDataTags(
  kind: "bootstrap" | "page" | "routes" | "redirects" | (typeof publicCollectionNames)[number],
  path?: string
): string[] {
  const tags = ["public:all:v1"];
  if (kind === "bootstrap" || kind === "page")
    tags.push("public:bootstrap", "public:routes", ...shellTags, "public:media");
  if (kind === "page") tags.push("public:popups", ...(path ? [publicPathTag(path)] : []));
  else if (kind === "routes") tags.push("public:routes");
  else if (kind === "redirects") tags.push("public:redirects");
  else if (kind !== "bootstrap")
    tags.push("public:collection:" + kind, "public:media", "public:routes");
  return tags;
}
export function tagsForPublicChange(event: PublicContentChange): string[] {
  if (event.structural) return ["public:all:v1"];
  return [
    ...new Set([
      ...event.pageIds.map((id) => "public:page:" + id),
      ...event.paths.map(publicPathTag),
      ...event.collections.map((key) => "public:collection:" + key),
      ...event.shellScopes.map((scope) => "public:shell:" + scope),
      ...(event.routesChanged ? ["public:routes", "public:bootstrap"] : []),
      ...(event.scope === "media" ? ["public:media"] : []),
      ...(event.scope === "popups" && (!event.pageIds.length || !event.paths.length)
        ? ["public:popups"]
        : []),
      ...(event.scope === "redirects" ? ["public:redirects", "public:routes"] : [])
    ])
  ];
}
export function warmupPathsForPublicChange(event: PublicContentChange): string[] {
  return [...new Set(event.paths)].slice(0, 12);
}
