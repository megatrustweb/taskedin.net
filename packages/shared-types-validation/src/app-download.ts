import { z } from "zod";

import { publicCtaExternalLinkKeySchema } from "./public-cta.ts";
import { publicHttpUrlSchema } from "./public-url.ts";

export const appDownloadPlatformSchema = z.enum(["ios", "android", "other"]);

export const publicAppDownloadRoutingConfigSchema = z
  .object({
    appStoreExternalLinkKey: publicCtaExternalLinkKeySchema,
    googlePlayExternalLinkKey: publicCtaExternalLinkKeySchema
  })
  .strict();

export const publicAppDownloadScanResponseSchema = z
  .object({
    platform: appDownloadPlatformSchema,
    destinationUrl: publicHttpUrlSchema.nullable(),
    iosUrl: publicHttpUrlSchema,
    androidUrl: publicHttpUrlSchema
  })
  .strict();

export const publicAppDownloadOptionsResponseSchema = z
  .object({
    iosUrl: publicHttpUrlSchema,
    androidUrl: publicHttpUrlSchema
  })
  .strict();

const availableAppDownloadMetricsSchema = z
  .object({
    available: z.literal(true),
    totalScans: z.number().int().nonnegative(),
    iosScans: z.number().int().nonnegative(),
    androidScans: z.number().int().nonnegative(),
    otherScans: z.number().int().nonnegative(),
    lastScannedAt: z.string().datetime({ offset: true }).nullable()
  })
  .strict();

export const appDownloadMetricsResponseSchema = z.discriminatedUnion("available", [
  z.object({ available: z.literal(false) }).strict(),
  availableAppDownloadMetricsSchema
]);

export type AppDownloadPlatform = z.infer<typeof appDownloadPlatformSchema>;
export type PublicAppDownloadRoutingConfig = z.infer<typeof publicAppDownloadRoutingConfigSchema>;
export type PublicAppDownloadScanResponse = z.infer<typeof publicAppDownloadScanResponseSchema>;
export type PublicAppDownloadOptionsResponse = z.infer<
  typeof publicAppDownloadOptionsResponseSchema
>;
export type AppDownloadMetricsResponse = z.infer<typeof appDownloadMetricsResponseSchema>;
