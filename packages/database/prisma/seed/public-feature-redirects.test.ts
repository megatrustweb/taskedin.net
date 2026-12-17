import { describe, expect, it } from "vitest";

import { publicFeatureDetailSeeds } from "./public-feature-details.ts";
import { publicFeatureRedirectSeeds } from "./public-feature-redirects.ts";

describe("retired Feature redirects", () => {
  it("defines all nine mappings for unprefixed, Arabic, and English permanent routes", () => {
    expect(publicFeatureRedirectSeeds).toHaveLength(27);
    expect(new Set(publicFeatureRedirectSeeds.map((redirect) => redirect.sourcePath)).size).toBe(
      27
    );
    expect(publicFeatureRedirectSeeds.every((redirect) => redirect.statusCode === 301)).toBe(true);
    expect(publicFeatureRedirectSeeds).toEqual(
      expect.arrayContaining([
        {
          sourcePath: "/features/business-management",
          statusCode: 301,
          targetPath: "/features/project-task-management"
        },
        {
          sourcePath: "/ar/features/knowledge-base",
          statusCode: 301,
          targetPath: "/ar/features/comments-files-updates"
        },
        {
          sourcePath: "/en/features/approvals",
          statusCode: 301,
          targetPath: "/en/features/goals-responsibilities"
        }
      ])
    );
  });

  it("never redirects a retained canonical slug or a path to itself", () => {
    const sources = new Set(publicFeatureRedirectSeeds.map((redirect) => redirect.sourcePath));
    for (const seed of publicFeatureDetailSeeds) {
      expect(sources.has(`/features/${seed.slugEn}`)).toBe(false);
      expect(sources.has(`/ar/features/${seed.slugAr}`)).toBe(false);
      expect(sources.has(`/en/features/${seed.slugEn}`)).toBe(false);
    }
    expect(
      publicFeatureRedirectSeeds.every((redirect) => redirect.sourcePath !== redirect.targetPath)
    ).toBe(true);
  });
});
