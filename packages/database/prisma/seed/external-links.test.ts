import { describe, expect, it } from "vitest";

import { buildExternalLinkSeedData, buildExternalLinkSeedUpdate } from "./external-links.ts";

const legacyPlaceholder = {
  labelAr: "Google Play",
  labelEn: "Google Play",
  metadata: {
    localPlaceholder: true,
    note: "Local development placeholder. TBD - to be provided by client."
  },
  openInNewTab: true,
  ordering: 4,
  status: "DRAFT",
  type: "GOOGLE_PLAY",
  url: null,
  visibleInAr: true,
  visibleInEn: true
} as const;

describe("buildExternalLinkSeedData", () => {
  it("publishes the approved official store destinations while leaving unknown links as drafts", () => {
    const links = buildExternalLinkSeedData({});

    expect(links.find((link) => link.key === "login")).toMatchObject({
      status: "ACTIVE",
      url: "https://portal.taskedin.net/auth/login"
    });
    expect(links.find((link) => link.key === "free_trial")).toMatchObject({
      status: "ACTIVE",
      url: "https://portal.taskedin.net/auth/register?packageId=1"
    });
    expect(links.find((link) => link.key === "google_play")).toMatchObject({
      metadata: {
        seedSource: "user-approved-official-store-url"
      },
      status: "ACTIVE",
      url: "https://play.google.com/store/apps/details?id=com.megatrust.taskedinpro&hl=en"
    });
    expect(links.find((link) => link.key === "app_store")).toMatchObject({
      metadata: {
        seedSource: "user-approved-official-store-url"
      },
      status: "ACTIVE",
      url: "https://apps.apple.com/eg/app/taskedin-team-task-manager/id1593347270"
    });
    expect(links.find((link) => link.key === "linkedin")).toMatchObject({
      metadata: {
        seedSource: "verified-taskedin-company-profile"
      },
      status: "ACTIVE",
      url: "https://www.linkedin.com/company/taskedin/"
    });
    expect(links.find((link) => link.key === "tiktok")).toMatchObject({
      metadata: {
        seedSource: "verified-official-taskedin-site"
      },
      status: "ACTIVE",
      url: "https://www.tiktok.com/@taskedin.app"
    });
    expect(links.find((link) => link.key === "instagram")).toMatchObject({
      metadata: {
        seedSource: "verified-taskedin-social-profile"
      },
      status: "ACTIVE",
      url: "https://www.instagram.com/taskedin.app/"
    });
    expect(links.find((link) => link.key === "facebook")).toMatchObject({
      metadata: {
        seedSource: "verified-taskedin-parent-brand-page"
      },
      status: "ACTIVE",
      url: "https://www.facebook.com/taskedin.net"
    });
    expect(links.find((link) => link.key === "subscription")).toMatchObject({
      status: "DRAFT",
      url: null
    });
  });

  it("accepts environment overrides and rejects unsafe destination protocols", () => {
    const links = buildExternalLinkSeedData({
      SEED_HEADER_FREE_TRIAL_URL: "https://portal.taskedin.net/custom-registration",
      SEED_HEADER_LOGIN_URL: "https://portal.taskedin.net/custom-login"
    });

    expect(links.find((link) => link.key === "login")?.url).toBe(
      "https://portal.taskedin.net/custom-login"
    );
    expect(links.find((link) => link.key === "free_trial")?.url).toBe(
      "https://portal.taskedin.net/custom-registration"
    );
    expect(() =>
      buildExternalLinkSeedData({ SEED_HEADER_LOGIN_URL: "javascript:alert(1)" })
    ).toThrow("SEED_HEADER_LOGIN_URL must be a valid HTTP(S) URL.");
  });

  it.each([
    [
      "google_play",
      legacyPlaceholder,
      "https://play.google.com/store/apps/details?id=com.megatrust.taskedinpro&hl=en"
    ],
    [
      "app_store",
      {
        ...legacyPlaceholder,
        labelAr: "App Store",
        labelEn: "App Store",
        ordering: 5,
        type: "APP_STORE"
      },
      "https://apps.apple.com/eg/app/taskedin-team-task-manager/id1593347270"
    ]
  ] as const)(
    "upgrades the untouched %s placeholder to its approved official destination",
    (key, placeholder, officialUrl) => {
      const desired = buildExternalLinkSeedData({}).find((link) => link.key === key);

      expect(desired && buildExternalLinkSeedUpdate({ key, ...placeholder }, desired)).toEqual({
        metadata: {
          seedSource: "user-approved-official-store-url"
        },
        status: "ACTIVE",
        url: officialUrl
      });
    }
  );

  it.each([
    [
      "google_play",
      legacyPlaceholder,
      "https://play.google.com/store/apps/details?id=com.megatrust.taskedinpro&hl=en"
    ],
    [
      "app_store",
      {
        ...legacyPlaceholder,
        labelAr: "App Store",
        labelEn: "App Store",
        ordering: 5,
        type: "APP_STORE"
      },
      "https://apps.apple.com/eg/app/taskedin-team-task-manager/id1593347270"
    ]
  ] as const)(
    "replaces the untouched Google placeholder for %s with its approved official destination",
    (key, placeholder, officialUrl) => {
      const desired = buildExternalLinkSeedData({}).find((link) => link.key === key);

      expect(
        desired &&
          buildExternalLinkSeedUpdate(
            {
              key,
              ...placeholder,
              metadata: {
                localPlaceholder: true,
                note: "User-approved local default. Replace with the official store URL before production.",
                seedSource: "user-approved-local-default"
              },
              status: "ACTIVE",
              url: "https://google.com/"
            },
            desired
          )
      ).toEqual({
        metadata: {
          seedSource: "user-approved-official-store-url"
        },
        status: "ACTIVE",
        url: officialUrl
      });
    }
  );

  it("preserves an Admin-managed store destination during later seed runs", () => {
    const desired = buildExternalLinkSeedData({}).find((link) => link.key === "google_play");

    expect(
      desired &&
        buildExternalLinkSeedUpdate(
          {
            key: "google_play",
            ...legacyPlaceholder,
            metadata: { source: "admin" },
            status: "ACTIVE",
            url: "https://play.google.com/store/apps/details?id=managed"
          },
          desired
        )
    ).toEqual({});
  });
});
