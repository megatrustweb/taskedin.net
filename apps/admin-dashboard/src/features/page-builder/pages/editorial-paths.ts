import type { CmsPage } from "../../../lib/types";
import { featureDetailTemplates } from "@taskedin/shared-types-validation";

export const scopePaths = {
  general: "/pages",
  features: "/features",
  blogs: "/blogs"
} as const;
export type PageListScope = keyof typeof scopePaths;
export type EditorialScope = Exclude<PageListScope, "general">;

export const editorialDefaults = {
  features: {
    purpose: "FEATURE_DETAIL",
    parent: "FEATURES_INDEX",
    template: featureDetailTemplates[0].key
  },
  blogs: { purpose: "BLOG_POST", parent: "BLOG_INDEX", template: "blog_post_template" }
} as const;

export function pageListScope(purpose: CmsPage["purpose"]): PageListScope {
  return purpose === "FEATURE_DETAIL" ? "features" : purpose === "BLOG_POST" ? "blogs" : "general";
}

export function pageEditorHref(page: Pick<CmsPage, "id" | "purpose">) {
  return `${scopePaths[pageListScope(page.purpose)]}/${page.id}`;
}
