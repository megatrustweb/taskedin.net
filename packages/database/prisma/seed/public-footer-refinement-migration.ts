type JsonObject = Record<string, unknown>;

const legacySocialLinks = [
  {
    id: "footer-social",
    label: { ar: "قنوات التواصل", en: "Social" },
    externalLinkKey: "social"
  }
];

const initialRefinedSocialLinks = [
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

const refinedSocialLinks = [
  initialRefinedSocialLinks[0],
  {
    id: "footer-instagram",
    label: { ar: "إنستغرام", en: "Instagram" },
    externalLinkKey: "instagram"
  },
  initialRefinedSocialLinks[1],
  {
    id: "footer-facebook",
    label: { ar: "فيسبوك", en: "Facebook" },
    externalLinkKey: "facebook"
  }
];

const legacyPlatformLinks = [
  {
    id: "footer-platforms",
    label: { ar: "منصاتنا", en: "Our Platforms" },
    externalLinkKey: "our_platforms"
  }
];

const refinedPlatformLinks = [
  {
    id: "footer-google-play",
    label: { ar: "Google Play", en: "Google Play" },
    externalLinkKey: "google_play"
  },
  {
    id: "footer-app-store",
    label: { ar: "App Store", en: "App Store" },
    externalLinkKey: "app_store"
  },
  ...legacyPlatformLinks
];

function isJsonObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sameJson(left: unknown, right: unknown) {
  const canonicalize = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(canonicalize);
    if (!isJsonObject(value)) return value;
    return Object.fromEntries(
      Object.keys(value)
        .sort()
        .map((key) => [key, canonicalize(value[key])])
    );
  };
  return JSON.stringify(canonicalize(left)) === JSON.stringify(canonicalize(right));
}

type NavigationMigration = {
  legacyNavigationGroups: unknown;
  earlierNavigationGroups?: unknown;
  previousRefinedNavigationGroups?: unknown;
  refinedNavigationGroups: unknown;
};

export function migratePublicFooterContentV2(value: unknown, navigation?: NavigationMigration) {
  if (!isJsonObject(value) || value.version !== 1) return { changed: false, value };

  const migrateSocials =
    sameJson(value.socialLinks, legacySocialLinks) ||
    sameJson(value.socialLinks, initialRefinedSocialLinks);
  const migratePlatforms = sameJson(value.platformLinks, legacyPlatformLinks);
  const migrateNavigation =
    navigation !== undefined &&
    (sameJson(value.navigationGroups, navigation.legacyNavigationGroups) ||
      (navigation.earlierNavigationGroups !== undefined &&
        sameJson(value.navigationGroups, navigation.earlierNavigationGroups)) ||
      (navigation.previousRefinedNavigationGroups !== undefined &&
        sameJson(value.navigationGroups, navigation.previousRefinedNavigationGroups)));
  if (!migrateSocials && !migratePlatforms && !migrateNavigation) {
    return { changed: false, value };
  }

  return {
    changed: true,
    value: {
      ...value,
      ...(migrateSocials ? { socialLinks: refinedSocialLinks } : {}),
      ...(migratePlatforms ? { platformLinks: refinedPlatformLinks } : {}),
      ...(migrateNavigation ? { navigationGroups: navigation.refinedNavigationGroups } : {})
    }
  };
}
