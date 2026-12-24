import { z } from "zod";
import { publicLogoTones } from "@taskedin/shared-types-validation";

const logoTone = z.union([
  z.enum(publicLogoTones),
  z.string().regex(/^#[a-f0-9]{6}$/i),
  z.literal("")
]);

// Older marquees may contain text-only logos, without media or icon metadata.
const logoItems = z.array(z.union([z.string(), z.object({ tone: logoTone.optional() })]));
export const logoMarqueeContent = z.object({
  logos: logoItems.optional(),
  items: logoItems.optional()
});

export const logoMarqueeConfig = z.object({
  logoGap: z.number().int().min(12).max(160).optional(),
  showLogoLabels: z.boolean().optional()
});
