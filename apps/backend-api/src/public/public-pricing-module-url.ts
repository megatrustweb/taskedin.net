import { sanitizePublicHttpUrl } from "@taskedin/shared-types-validation";

export function pricingModuleUrl(input: unknown) {
  const url = sanitizePublicHttpUrl(input);
  // Check the original authority. URL parsing discards an empty userinfo prefix.
  return url && /^https?:\/\/[^/?#@]+(?:[/?#]|$)/i.test(url) ? url : null;
}
