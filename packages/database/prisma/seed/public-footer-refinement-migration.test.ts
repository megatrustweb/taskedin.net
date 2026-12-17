import { describe, expect, it } from "vitest";

import { migratePublicFooterContentV2 } from "./public-footer-refinement-migration.ts";

const navigationMigration = {
  legacyNavigationGroups: [
    {
      id: "footer-product",
      title: { ar: "المنتج", en: "Product" },
      items: [{ id: "footer-features", navigationItemId: "navigation-features" }]
    }
  ],
  refinedNavigationGroups: [
    {
      id: "footer-features",
      title: { ar: "المميزات", en: "Features" },
      items: [{ id: "footer-features-overview", navigationItemId: "navigation-features" }]
    }
  ],
  previousRefinedNavigationGroups: [
    {
      id: "footer-features",
      title: { ar: "المميزات", en: "Features" },
      items: [
        { id: "footer-features-overview", navigationItemId: "old-features" },
        { id: "footer-smart-dashboards", navigationItemId: "old-dashboard" },
        { id: "footer-task-execution", navigationItemId: "old-task" }
      ]
    }
  ]
};

function legacyFooterContent() {
  return {
    version: 1,
    brandDescription: { ar: "وصف", en: "Description" },
    navigationGroups: navigationMigration.legacyNavigationGroups,
    policyGroups: [],
    contactValues: [],
    socialLinks: [
      {
        id: "footer-social",
        label: { ar: "قنوات التواصل", en: "Social" },
        externalLinkKey: "social"
      }
    ],
    platformLinks: [
      {
        id: "footer-platforms",
        label: { ar: "منصاتنا", en: "Our Platforms" },
        externalLinkKey: "our_platforms"
      }
    ]
  };
}

describe("public footer social and store seed migration", () => {
  it("upgrades only the recognized seeded social and platform references", () => {
    const result = migratePublicFooterContentV2(legacyFooterContent(), navigationMigration);

    expect(result.changed).toBe(true);
    expect(result.value).toMatchObject({
      brandDescription: { ar: "وصف", en: "Description" },
      socialLinks: [
        { externalLinkKey: "linkedin", id: "footer-linkedin" },
        { externalLinkKey: "instagram", id: "footer-instagram" },
        { externalLinkKey: "tiktok", id: "footer-tiktok" },
        { externalLinkKey: "facebook", id: "footer-facebook" }
      ],
      platformLinks: [
        { externalLinkKey: "google_play", id: "footer-google-play" },
        { externalLinkKey: "app_store", id: "footer-app-store" },
        { externalLinkKey: "our_platforms", id: "footer-platforms" }
      ],
      navigationGroups: navigationMigration.refinedNavigationGroups
    });
  });

  it("adds the two new socials to the previous refined default", () => {
    const current = legacyFooterContent();
    current.socialLinks = [
      {
        id: "footer-linkedin",
        label: { ar: "لينكدإن", en: "LinkedIn" },
        externalLinkKey: "linkedin"
      },
      {
        id: "footer-tiktok",
        label: { ar: "تيك توك", en: "TikTok" },
        externalLinkKey: "tiktok"
      }
    ];

    const result = migratePublicFooterContentV2(current);

    expect(result.changed).toBe(true);
    expect(result.value).toMatchObject({
      socialLinks: [
        { externalLinkKey: "linkedin" },
        { externalLinkKey: "instagram" },
        { externalLinkKey: "tiktok" },
        { externalLinkKey: "facebook" }
      ]
    });
  });

  it("matches seeded navigation semantically when database JSON key order differs", () => {
    const current = legacyFooterContent();
    current.navigationGroups = [
      {
        id: "footer-product",
        items: [{ id: "footer-features", navigationItemId: "navigation-features" }],
        title: { en: "Product", ar: "المنتج" }
      }
    ];

    const result = migratePublicFooterContentV2(current, navigationMigration);

    expect(result.changed).toBe(true);
    expect(result.value).toMatchObject({
      navigationGroups: navigationMigration.refinedNavigationGroups
    });
  });

  it("upgrades the previous seeded feature links only with their exact retired row ids", () => {
    const current = legacyFooterContent();
    current.navigationGroups = navigationMigration.previousRefinedNavigationGroups;
    current.socialLinks = [
      { id: "custom-social", label: { ar: "مخصص", en: "Custom" }, externalLinkKey: "custom" }
    ];
    current.platformLinks = [
      {
        id: "custom-platform",
        label: { ar: "منصة مخصصة", en: "Custom platform" },
        externalLinkKey: "custom"
      }
    ];

    const result = migratePublicFooterContentV2(current, navigationMigration);

    expect(result.changed).toBe(true);
    expect(result.value).toMatchObject({
      navigationGroups: navigationMigration.refinedNavigationGroups,
      platformLinks: current.platformLinks,
      socialLinks: current.socialLinks
    });

    const customized = structuredClone(current);
    customized.navigationGroups[0]!.items[1]!.navigationItemId = "admin-selected-target";
    expect(migratePublicFooterContentV2(customized, navigationMigration).changed).toBe(false);
  });

  it("preserves Admin-managed lists and can migrate only the untouched list", () => {
    const current = legacyFooterContent();
    current.socialLinks = [
      {
        id: "custom-social",
        label: { ar: "اجتماعي", en: "Social custom" },
        externalLinkKey: "custom_social"
      }
    ];

    const result = migratePublicFooterContentV2(current, navigationMigration);

    expect(result.changed).toBe(true);
    expect(result.value).toMatchObject({ socialLinks: current.socialLinks });
    expect(result.value).toMatchObject({
      platformLinks: [
        { externalLinkKey: "google_play" },
        { externalLinkKey: "app_store" },
        { externalLinkKey: "our_platforms" }
      ]
    });
  });

  it("is idempotent and ignores malformed or unrelated content", () => {
    const first = migratePublicFooterContentV2(legacyFooterContent(), navigationMigration);
    const second = migratePublicFooterContentV2(first.value, navigationMigration);

    expect(second.changed).toBe(false);
    expect(migratePublicFooterContentV2("legacy").changed).toBe(false);
    expect(migratePublicFooterContentV2({ version: 2 }).changed).toBe(false);
  });
});
