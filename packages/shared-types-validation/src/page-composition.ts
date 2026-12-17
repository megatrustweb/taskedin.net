import { z } from "zod";

export const defaultPageArtworkFileName =
  "f58c26068f9f95d335bbd7d6b31b7e060fbb3509554ba6ee637d91619d1a8139.png";

export const pagePurposeValues = [
  "HOME",
  "STANDARD",
  "ABOUT",
  "FEATURES_INDEX",
  "FEATURE_DETAIL",
  "BLOG_INDEX",
  "BLOG_POST",
  "PRICING",
  "CONTACT",
  "FAQ",
  "ONBOARDING",
  "POLICY",
  "NOT_FOUND"
] as const;

export const pagePurposeSchema = z.enum(pagePurposeValues);
export type PagePurpose = z.infer<typeof pagePurposeSchema>;

export const pageCompositionModeSchema = z.enum(["TEMPLATE", "CUSTOM"]);
export type PageCompositionMode = z.infer<typeof pageCompositionModeSchema>;

export const templateApplicationModeSchema = z.enum(["REPLACE", "APPEND"]);
export type TemplateApplicationMode = z.infer<typeof templateApplicationModeSchema>;

export const structuralCompositionMutationSchema = z.enum([
  "ADD",
  "APPEND_TEMPLATE",
  "DUPLICATE",
  "DELETE",
  "REORDER",
  "HIDE",
  "RESTORE"
]);
export type StructuralCompositionMutation = z.infer<typeof structuralCompositionMutationSchema>;

export function modeAfterStructuralMutation(current: PageCompositionMode): "CUSTOM" {
  return current === "TEMPLATE" ? "CUSTOM" : current;
}
