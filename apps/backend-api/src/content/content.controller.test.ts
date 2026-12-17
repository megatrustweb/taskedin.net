import "reflect-metadata";

import { describe, expect, it } from "vitest";

import { PERMISSIONS_KEY } from "../common/decorators/permissions.decorator.js";
import { ContentController } from "./content.controller.js";

function permissionsFor(method: keyof ContentController) {
  return Reflect.getMetadata(PERMISSIONS_KEY, ContentController.prototype[method]);
}

describe("ContentController collection permissions", () => {
  it.each([
    ["deleteFeatureCategory", "features.write"],
    ["deleteBlogCategory", "blog.write"],
    ["deleteBlogTag", "blog.write"]
  ] as const)("protects %s with %s", (method, permission) => {
    expect(permissionsFor(method)).toEqual([
      permission,
      permission.replace(".write", ".taxonomy.delete")
    ]);
  });

  it.each([
    ["features", "features.read"],
    ["featureCategories", "features.read"],
    ["featureCategoryDependencies", "features.read"],
    ["blogPosts", "blog.read"],
    ["blogCategories", "blog.read"],
    ["blogCategoryDependencies", "blog.read"],
    ["blogTags", "blog.read"],
    ["blogTagDependencies", "blog.read"],
    ["faqs", "pages.read"],
    ["faqCategories", "pages.read"],
    ["onboardingVideos", "pages.read"],
    ["onboardingCategories", "pages.read"]
  ] as const)("protects %s with %s", (method, permission) => {
    expect(permissionsFor(method)).toEqual([permission]);
  });

  it.each([
    ["upsertFeature", "features.write"],
    ["createFeatureCategory", "features.write"],
    ["createBlogPost", "blog.write"],
    ["createBlogCategory", "blog.write"],
    ["createBlogTag", "blog.write"],
    ["createFaq", "pages.write"],
    ["createFaqCategory", "pages.write"],
    ["createOnboardingVideo", "pages.write"],
    ["createOnboardingCategory", "pages.write"]
  ] as const)("protects %s with %s", (method, permission) => {
    expect(permissionsFor(method)).toEqual([permission]);
  });
});
