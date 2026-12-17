import { z } from "zod";
import { sanitizePublicInternalUrl } from "./public-url-sanitizers.ts";

const internalPath = z
  .string()
  .max(2048)
  .refine(
    (value) =>
      sanitizePublicInternalUrl(value) === value && value.startsWith("/") && !value.startsWith("//")
  );
export const publicRouteResolutionSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("redirect"),
      targetPath: internalPath,
      statusCode: z.union([z.literal(301), z.literal(302), z.literal(307), z.literal(308)]),
      preserveSearch: z.literal(true).optional()
    })
    .strict(),
  z
    .object({ kind: z.literal("found"), pathname: internalPath, language: z.enum(["ar", "en"]) })
    .strict(),
  z.object({ kind: z.literal("missing"), language: z.enum(["ar", "en"]) }).strict()
]);
export type PublicRouteResolution = z.infer<typeof publicRouteResolutionSchema>;
