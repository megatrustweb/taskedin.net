import { z } from "zod";

import {
  isSafePublicHttpUrl,
  isSafePublicInternalUrl,
  isSafePublicSamePageAnchor
} from "./public-url-sanitizers.ts";

export {
  currentUploadUrl,
  isLibraryRasterUrl,
  isTrustpilotProfileUrl,
  namedUploadUrl,
  originalUploadPath,
  sanitizePublicCanonicalUrl,
  sanitizePublicCtaInternalUrl,
  sanitizePublicHttpUrl,
  sanitizePublicInternalUrl
} from "./public-url-sanitizers.ts";

const maximumPublicUrlLength = 2_048;

export const publicInternalUrlSchema = z
  .string()
  .max(maximumPublicUrlLength)
  .refine(isSafePublicInternalUrl, "Only a safe root-relative public URL is allowed.");

export const publicHttpUrlSchema = z
  .string()
  .max(maximumPublicUrlLength)
  .refine(isSafePublicHttpUrl, "Only a safe absolute HTTP(S) public URL is allowed.");

export const publicCanonicalUrlSchema = z
  .string()
  .max(maximumPublicUrlLength)
  .refine(
    (value) => isSafePublicInternalUrl(value) || isSafePublicHttpUrl(value),
    "Only a safe root-relative or absolute HTTP(S) public URL is allowed."
  );

export const publicSamePageAnchorSchema = z
  .string()
  .max(129)
  .refine(isSafePublicSamePageAnchor, "Only a safe same-page anchor is allowed.");

export const publicCtaInternalUrlSchema = z.union([
  publicInternalUrlSchema,
  publicSamePageAnchorSchema
]);
