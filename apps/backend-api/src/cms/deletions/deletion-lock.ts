import { ConflictException } from "@nestjs/common";
import type { Tx } from "./deletion-subject.js";

// JSON card/link writes are not covered by foreign-key row locks. Take a
// short, fail-fast lock only at confirmation, before reading the fresh plan.
// Readers remain available. A concurrent author wins and the caller retries.
export async function lockDestinations(tx: Tx) {
  try {
    await tx.$executeRaw`LOCK TABLE "Page", "PageWidget", "BlockDefinition", "TemplateSection",
   "Feature", "FeatureCardPresentation", "FeatureCategory", "BlogPost", "BlogCategory",
   "BlogTag", "BlogPostTag", "NavigationItem", "FooterSection", "ExternalLink",
   "PublicRedirect", "SiteSettings", "BrandingSettings", "PopupCampaign", "PopupCampaignTargetPage",
   "PopupTypeDefaults", "FAQItem", "OnboardingVideo", "PricingPlan" IN SHARE ROW EXCLUSIVE MODE NOWAIT`;
  } catch (error) {
    const failure = error as { code?: string; meta?: { code?: string } };
    if (failure.code === "P2010" && failure.meta?.code === "55P03")
      throw new ConflictException({
        code: "DELETION_BUSY",
        message: "Another edit is in progress. Refresh the preview and try again."
      });
    throw error;
  }
}
