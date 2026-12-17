const headerDestinationDefaults = {
  login: {
    environmentKey: "SEED_HEADER_LOGIN_URL",
    url: "https://portal.taskedin.net/auth/login"
  },
  free_trial: {
    environmentKey: "SEED_HEADER_FREE_TRIAL_URL",
    url: "https://portal.taskedin.net/auth/register?packageId=1"
  }
} as const;

const storeDestinationDefaults = {
  google_play: new URL(
    "https://play.google.com/store/apps/details?id=com.megatrust.taskedinpro&hl=en"
  ).toString(),
  app_store: new URL(
    "https://apps.apple.com/eg/app/taskedin-team-task-manager/id1593347270"
  ).toString()
} as const;
const verifiedSocialDestinationDefaults = {
  facebook: {
    seedSource: "verified-taskedin-parent-brand-page",
    url: new URL("https://www.facebook.com/taskedin.net").toString()
  },
  instagram: {
    seedSource: "verified-taskedin-social-profile",
    url: new URL("https://www.instagram.com/taskedin.app/").toString()
  },
  linkedin: {
    seedSource: "verified-taskedin-company-profile",
    url: new URL("https://www.linkedin.com/company/taskedin/").toString()
  },
  tiktok: {
    seedSource: "verified-official-taskedin-site",
    url: new URL("https://www.tiktok.com/@taskedin.app").toString()
  }
} as const;
const storeDestinationKeys = new Set(Object.keys(storeDestinationDefaults));
const previousLocalStoreDestinationUrl = new URL("https://google.com").toString();
const legacyPlaceholderNote = "Local development placeholder. TBD - to be provided by client.";
const previousStorePlaceholderNote =
  "User-approved local default. Replace with the official store URL before production.";

const externalLinkDefinitions = [
  ["login", "OTHER", "تسجيل الدخول", "Login"],
  ["free_trial", "FREE_TRIAL", "تجربة مجانية", "Free Trial"],
  ["subscription", "SUBSCRIPTION", "الاشتراك", "Subscription"],
  ["app_support_form", "APP_SUPPORT_FORM", "دعم التطبيق", "App Support"],
  ["google_play", "GOOGLE_PLAY", "Google Play", "Google Play"],
  ["app_store", "APP_STORE", "App Store", "App Store"],
  ["our_platforms", "OUR_PLATFORMS", "منصاتنا", "Our Platforms"],
  ["social", "SOCIAL", "قنوات التواصل", "Social"],
  ["linkedin", "SOCIAL", "لينكدإن", "LinkedIn"],
  ["tiktok", "SOCIAL", "تيك توك", "TikTok"],
  ["instagram", "SOCIAL", "إنستغرام", "Instagram"],
  ["facebook", "SOCIAL", "فيسبوك", "Facebook"]
] as const;

function managedHeaderDestination(
  key: string,
  environment: NodeJS.ProcessEnv
): { environmentKey: string; url: string } | null {
  if (key !== "login" && key !== "free_trial") return null;

  const defaults = headerDestinationDefaults[key];
  const configuredUrl = environment[defaults.environmentKey]?.trim() || defaults.url;
  let parsed: URL;
  try {
    parsed = new URL(configuredUrl);
  } catch {
    throw new Error(`${defaults.environmentKey} must be a valid HTTP(S) URL.`);
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error(`${defaults.environmentKey} must be a valid HTTP(S) URL.`);
  }

  return { environmentKey: defaults.environmentKey, url: parsed.toString() };
}

export function buildExternalLinkSeedData(environment: NodeJS.ProcessEnv = process.env) {
  return externalLinkDefinitions.map(([key, type, labelAr, labelEn], ordering) => {
    const headerDestination = managedHeaderDestination(key, environment);
    const storeDestination =
      key in storeDestinationDefaults
        ? storeDestinationDefaults[key as keyof typeof storeDestinationDefaults]
        : null;
    const socialDestination =
      key in verifiedSocialDestinationDefaults
        ? verifiedSocialDestinationDefaults[key as keyof typeof verifiedSocialDestinationDefaults]
        : null;
    const destinationUrl =
      headerDestination?.url ?? storeDestination ?? socialDestination?.url ?? null;
    return {
      key,
      labelAr,
      labelEn,
      metadata: headerDestination
        ? {
            environmentKey: headerDestination.environmentKey,
            seedSource: "official-taskedin-site"
          }
        : storeDestination
          ? {
              seedSource: "user-approved-official-store-url"
            }
          : socialDestination
            ? {
                seedSource: socialDestination.seedSource
              }
            : {
                localPlaceholder: true,
                note: legacyPlaceholderNote
              },
      openInNewTab: true,
      ordering,
      status: destinationUrl ? ("ACTIVE" as const) : ("DRAFT" as const),
      type,
      url: destinationUrl,
      visibleInAr: true,
      visibleInEn: true
    };
  });
}

type ExistingExternalLinkSeedData = {
  key: string;
  labelAr: string | null;
  labelEn: string | null;
  metadata: unknown;
  openInNewTab: boolean;
  ordering: number;
  status: string;
  type: string;
  url: string | null;
  visibleInAr: boolean;
  visibleInEn: boolean;
};

function hasLegacyPlaceholderMetadata(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const metadata = value as Record<string, unknown>;
  return (
    Object.keys(metadata).length === 2 &&
    metadata.localPlaceholder === true &&
    metadata.note === legacyPlaceholderNote
  );
}

function hasPreviousStorePlaceholderMetadata(value: unknown): boolean {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const metadata = value as Record<string, unknown>;
  return (
    Object.keys(metadata).length === 3 &&
    metadata.localPlaceholder === true &&
    metadata.note === previousStorePlaceholderNote &&
    metadata.seedSource === "user-approved-local-default"
  );
}

export function buildExternalLinkSeedUpdate(
  existing: ExistingExternalLinkSeedData | null,
  next: ReturnType<typeof buildExternalLinkSeedData>[number]
) {
  if (!existing || existing.key !== next.key || !storeDestinationKeys.has(existing.key)) {
    return {};
  }

  const definitionIndex = externalLinkDefinitions.findIndex(([key]) => key === existing.key);
  const definition = externalLinkDefinitions[definitionIndex];
  if (!definition) return {};
  const [, type, labelAr, labelEn] = definition;
  const isUntouchedPlaceholder =
    existing.labelAr === labelAr &&
    existing.labelEn === labelEn &&
    hasLegacyPlaceholderMetadata(existing.metadata) &&
    existing.openInNewTab &&
    existing.ordering === definitionIndex &&
    existing.status === "DRAFT" &&
    existing.type === type &&
    existing.url === null &&
    existing.visibleInAr &&
    existing.visibleInEn;
  const isUntouchedPreviousStoreDefault =
    existing.labelAr === labelAr &&
    existing.labelEn === labelEn &&
    hasPreviousStorePlaceholderMetadata(existing.metadata) &&
    existing.openInNewTab &&
    existing.ordering === definitionIndex &&
    existing.status === "ACTIVE" &&
    existing.type === type &&
    existing.url === previousLocalStoreDestinationUrl &&
    existing.visibleInAr &&
    existing.visibleInEn;

  return isUntouchedPlaceholder || isUntouchedPreviousStoreDefault
    ? { metadata: next.metadata, status: next.status, url: next.url }
    : {};
}
