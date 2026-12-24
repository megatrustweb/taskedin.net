import {
  isFooterOnlyNavigationItem,
  resolvePublicFooterContent,
  type BlockButtonStyle,
  type PublicFeatureIconKey,
  type PublicFooterContent,
  type PublicMedia,
  type PublicNavigationMetadata
} from "@taskedin/shared-types-validation";
import {
  sanitizePublicHttpUrl,
  sanitizePublicInternalUrl
} from "@taskedin/shared-types-validation/public-url-sanitizers";

import { eventNameForExternalKey } from "./analytics-events";
import { languageDirection, localizedCataloguePath, localizedString, pagePath } from "./i18n";
import { resolvePublicCtaDestination } from "./public-cta";
import { resolvePublicMediaUrl, selectPublicMedia, type SelectedPublicMedia } from "./public-media";
import type {
  JsonValue,
  PublicBootstrap,
  PublicExternalLink,
  PublicFooterSection,
  PublicNavigationItem,
  PublicPage,
  SupportedLanguage
} from "./types";
import { hasPagePurpose } from "./page-purpose";

export type ShellLinkKind = "external" | "internal";

export interface ShellTracking {
  eventName: string;
  eventParams: Record<string, string | number | boolean | undefined>;
}

export interface ShellLink {
  externalLinkKey?: string;
  href: string;
  id: string;
  kind: ShellLinkKind;
  label: string;
  openInNewTab: boolean;
  tracking?: ShellTracking;
}

export interface ShellHeaderAction extends ShellLink {
  buttonStyle?: BlockButtonStyle;
  emphasis: "primary" | "secondary" | "text";
}

export interface ShellNavigationItem {
  featureIconKey?: PublicFeatureIconKey;
  badge?: string;
  children: ShellNavigationItem[];
  columns: 1 | 2 | 3 | 4;
  current?: boolean;
  externalLinkKey?: string;
  featuredMedia: SelectedPublicMedia | null;
  href?: string;
  iconMedia: SelectedPublicMedia | null;
  id: string;
  kind?: ShellLinkKind;
  label: string;
  linkCurrent: boolean;
  metadata: PublicNavigationMetadata;
  openInNewTab: boolean;
  overviewLabel: string;
  presentation: PublicNavigationMetadata["presentation"];
  toggleLabel: string;
  tracking?: ShellTracking;
}

export interface ShellFooterGroup {
  html?: string;
  id: string;
  items: string[];
  links: ShellLink[];
  text?: string;
  title?: string;
}

export interface ShellFooterExternalLink extends ShellLink {
  iconMedia: SelectedPublicMedia | null;
}

export interface ShellFooterModel {
  brandDescription: string | null;
  companyProfile: ShellLink | null;
  contacts: Array<{ id: string; label: string; value: string }>;
  groups: ShellFooterGroup[];
  platformLinks: ShellFooterExternalLink[];
  policyGroups: ShellFooterGroup[];
  socialLinks: ShellFooterExternalLink[];
}

interface NavigationTarget {
  externalLinkKey?: string;
  href: string;
  kind: ShellLinkKind;
  openInNewTab: boolean;
  tracking?: ShellTracking;
}

interface FooterAccumulator extends ShellFooterModel {
  structuredBrandDescription: string | null;
}

function isVisible(
  language: SupportedLanguage,
  value: { visibleInAr?: boolean | null; visibleInEn?: boolean | null }
) {
  return language === "ar" ? value.visibleInAr !== false : value.visibleInEn !== false;
}

function localizedUiText(language: SupportedLanguage) {
  return language === "ar"
    ? {
        backdrop: "إغلاق القائمة",
        closeBanner: "إغلاق الإعلان",
        closeMenu: "إغلاق القائمة",
        languageSwitch: "التبديل إلى الإنجليزية",
        primaryNavigation: "التنقل الرئيسي"
      }
    : {
        backdrop: "Close menu",
        closeBanner: "Close announcement",
        closeMenu: "Close menu",
        languageSwitch: "Switch to Arabic",
        primaryNavigation: "Primary navigation"
      };
}

function tracking(
  externalLinkKey: string,
  placement: ShellTracking["eventParams"]["placement"]
): ShellTracking {
  return {
    eventName: eventNameForExternalKey(externalLinkKey),
    eventParams: { externalLinkKey, placement }
  };
}

function externalById(
  links: PublicExternalLink[],
  id: string | null | undefined,
  language: SupportedLanguage
) {
  return links.find((link) => link.id === id && isVisible(language, link));
}

function externalByKey(
  links: PublicExternalLink[],
  key: string | null | undefined,
  language: SupportedLanguage
) {
  return links.find((link) => link.key === key && isVisible(language, link));
}

function externalTarget(
  link: PublicExternalLink | undefined,
  placement: ShellTracking["eventParams"]["placement"]
): NavigationTarget | null {
  const href = sanitizePublicHttpUrl(link?.url);
  if (!href || !link) return null;

  return {
    externalLinkKey: link.key,
    href,
    kind: "external",
    openInNewTab: link.openInNewTab === true,
    tracking: tracking(link.key, placement)
  };
}

function directTarget(value: unknown): NavigationTarget | null {
  const internalHref = sanitizePublicInternalUrl(value);
  if (internalHref) {
    return { href: internalHref, kind: "internal", openInNewTab: false };
  }

  const externalHref = sanitizePublicHttpUrl(value);
  return externalHref ? { href: externalHref, kind: "external", openInNewTab: false } : null;
}

function navigationTarget(
  item: PublicNavigationItem,
  links: PublicExternalLink[],
  language: SupportedLanguage
) {
  const localizedInternal = sanitizePublicInternalUrl(language === "ar" ? item.urlAr : item.urlEn);
  if (localizedInternal) {
    return { href: localizedInternal, kind: "internal", openInNewTab: false } as const;
  }

  return (
    directTarget(item.url) ??
    externalTarget(externalById(links, item.externalLinkId, language), "navigation")
  );
}

function stableOrder<T extends { ordering?: number | null }>(items: readonly T[]) {
  return items
    .map((item, inputIndex) => ({ inputIndex, item }))
    .sort(
      (left, right) =>
        (left.item.ordering ?? 0) - (right.item.ordering ?? 0) || left.inputIndex - right.inputIndex
    )
    .map(({ item }) => item);
}

function safeColumns(value: number | undefined): 1 | 2 | 3 | 4 {
  return value === 1 || value === 2 || value === 3 || value === 4 ? value : 2;
}

function navigationTree(
  items: PublicNavigationItem[],
  links: PublicExternalLink[],
  language: SupportedLanguage,
  mediaById: ReadonlyMap<string, PublicMedia>,
  currentPageId: string
): ShellNavigationItem[] {
  return stableOrder(items)
    .filter((item) => isVisible(language, item))
    .flatMap((item) => {
      const target = navigationTarget(item, links, language);
      const children = navigationTree(
        item.children ?? [],
        links,
        language,
        mediaById,
        currentPageId
      );
      if (!target && children.length === 0) return [];

      const label = localizedString(language, { ar: item.labelAr, en: item.labelEn });
      if (!label) return [];
      const metadata = item.metadata;
      const toggleLabel = language === "ar" ? `فتح قائمة ${label}` : `Open ${label} menu`;
      const overviewLabel = language === "ar" ? `نظرة عامة على ${label}` : `${label} overview`;

      return [
        {
          ...(metadata.badge
            ? { badge: localizedString(language, metadata.badge) || undefined }
            : {}),
          children,
          columns: safeColumns(metadata.columns),
          current: item.pageId === currentPageId || children.some((child) => child.current),
          ...(target ?? {}),
          featuredMedia: selectPublicMedia(mediaById, {
            fallbackAlt: label,
            language,
            mediaId: metadata.featuredMediaId,
            required: false,
            usage: "meaningful"
          }),
          ...(item.featureIconKey ? { featureIconKey: item.featureIconKey } : {}),
          iconMedia: selectPublicMedia(mediaById, {
            language,
            mediaId: metadata.iconMediaId,
            required: false,
            usage: "decorative"
          }),
          id: item.id,
          label,
          linkCurrent: item.pageId === currentPageId,
          metadata,
          openInNewTab: target?.openInNewTab ?? false,
          overviewLabel,
          presentation: metadata.presentation,
          toggleLabel
        }
      ];
    });
}

function flattenNavigation(
  items: ShellNavigationItem[],
  result = new Map<string, ShellNavigationItem>()
) {
  for (const item of items) {
    if (!result.has(item.id)) result.set(item.id, item);
    flattenNavigation(item.children, result);
  }
  return result;
}

function navigationLink(item: ShellNavigationItem, id: string, label: string): ShellLink | null {
  if (!item.href || !item.kind) return null;
  return {
    ...(item.externalLinkKey ? { externalLinkKey: item.externalLinkKey } : {}),
    href: item.href,
    id,
    kind: item.kind,
    label,
    openInNewTab: item.openInNewTab,
    ...(item.tracking ? { tracking: item.tracking } : {})
  };
}

function externalShellLink(
  reference: {
    id: string;
    label: { ar?: string | null; en?: string | null };
    externalLinkKey: string;
  },
  links: PublicExternalLink[],
  language: SupportedLanguage,
  placement: ShellTracking["eventParams"]["placement"]
): ShellLink | null {
  const link = externalByKey(links, reference.externalLinkKey, language);
  const target = externalTarget(link, placement);
  if (!target) return null;
  const label = localizedString(
    language,
    reference.label,
    localizedString(language, { ar: link?.labelAr, en: link?.labelEn })
  );
  if (!label) return null;

  return { id: reference.id, label, ...target };
}

function structuredGroup(
  group: PublicFooterContent["navigationGroups"][number],
  navigationById: ReadonlyMap<string, ShellNavigationItem>,
  bootstrap: PublicBootstrap,
  language: SupportedLanguage
): ShellFooterGroup | null {
  const groupLinks = group.items.flatMap((reference, index) => {
    const link = footerLink(reference, index, navigationById, bootstrap, language, group.id);
    return link ? [link] : [];
  });
  if (groupLinks.length === 0) return null;

  const title = localizedString(language, group.title);
  return {
    id: group.id,
    items: [],
    links: groupLinks,
    ...(title ? { title } : {})
  };
}

const allowedFooterHtmlTags = new Set(["br", "em", "li", "ol", "p", "strong", "ul"]);

export function sanitizeLegacyFooterHtml(input: unknown): string | null {
  if (typeof input !== "string") return null;
  const value = input.trim();
  if (!value) return null;

  const tags: string[] = [];
  const tokenized = value.slice(0, 20_000).replace(/<!--[\s\S]*?-->|<![^>]*>|<[^>]*>/g, (tag) => {
    const match = /^<\s*(\/?)\s*([a-z0-9-]+)(?:\s[^<>]*?)?\s*\/?\s*>$/i.exec(tag);
    if (!match) return "";
    const name = match[2]?.toLowerCase() ?? "";
    if (!allowedFooterHtmlTags.has(name)) return "";
    const normalized = name === "br" ? "<br>" : `<${match[1] ? "/" : ""}${name}>`;
    const token = `\uE000${tags.length}\uE000`;
    tags.push(normalized);
    return token;
  });
  const escaped = tokenized
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
  const restored = escaped.replace(
    /\uE000(\d+)\uE000/g,
    (_token, index: string) => tags[Number(index)] ?? ""
  );
  return restored.trim() || null;
}

function footerLocalizedLabel(
  row: Record<string, unknown>,
  language: SupportedLanguage,
  fallback = ""
) {
  const labelObject =
    row.label && typeof row.label === "object" && !Array.isArray(row.label)
      ? (row.label as Record<string, unknown>)
      : null;
  const genericLabel = typeof row.label === "string" ? row.label : fallback;
  return localizedString(
    language,
    {
      ar:
        typeof row.labelAr === "string"
          ? row.labelAr
          : typeof labelObject?.ar === "string"
            ? labelObject.ar
            : null,
      en:
        typeof row.labelEn === "string"
          ? row.labelEn
          : typeof labelObject?.en === "string"
            ? labelObject.en
            : null
    },
    genericLabel
  );
}

export function footerLink(
  row: Record<string, unknown>,
  index: number,
  navigationById: ReadonlyMap<string, ShellNavigationItem>,
  bootstrap: PublicBootstrap,
  language: SupportedLanguage,
  sectionId: string
): ShellLink | null {
  const { defaultLanguage, externalLinks, routeCatalogue } = bootstrap;
  const id =
    typeof row.id === "string" && row.id.trim() ? row.id.trim() : `${sectionId}-link-${index}`;
  if (typeof row.navigationItemId === "string") {
    const navigation = navigationById.get(row.navigationItemId);
    if (!navigation) return null;
    const label = footerLocalizedLabel(row, language, navigation.label);
    return label ? navigationLink(navigation, id, label) : null;
  }

  if (typeof row.externalLinkKey === "string") {
    const external = externalByKey(externalLinks, row.externalLinkKey, language);
    const fallback = localizedString(language, {
      ar: external?.labelAr,
      en: external?.labelEn
    });
    const label = footerLocalizedLabel(row, language, fallback);
    return label
      ? externalShellLink(
          { externalLinkKey: row.externalLinkKey, id, label: { ar: label, en: label } },
          externalLinks,
          language,
          "footer"
        )
      : null;
  }

  const target = directTarget(typeof row.url === "string" ? row.url : row.href);
  const label = footerLocalizedLabel(row, language);
  if (!target || !label) return null;
  const href =
    target.kind === "internal"
      ? sanitizePublicInternalUrl(
          localizedCataloguePath(target.href, routeCatalogue, language, defaultLanguage)
        )
      : target.href;
  if (!href) return null;
  return {
    ...target,
    href,
    id,
    label,
    openInNewTab: target.kind === "external" && row.openInNewTab === true
  };
}

function legacyFooterGroup(
  section: PublicFooterSection,
  value: JsonValue,
  navigationById: ReadonlyMap<string, ShellNavigationItem>,
  bootstrap: PublicBootstrap,
  language: SupportedLanguage
): ShellFooterGroup | null {
  const title = localizedString(language, { ar: section.titleAr, en: section.titleEn });
  const base = {
    id: section.id,
    items: [] as string[],
    links: [] as ShellLink[],
    ...(title ? { title } : {})
  };

  if (typeof value === "string") {
    const text = value.trim();
    return text ? { ...base, text } : null;
  }
  if (Array.isArray(value)) {
    const items = value.flatMap((item) =>
      typeof item === "string" && item.trim() ? [item.trim()] : []
    );
    return items.length ? { ...base, items } : null;
  }
  if (!value || typeof value !== "object") return null;

  const object = value as Record<string, unknown>;
  const html = sanitizeLegacyFooterHtml(object.html);
  const rows = Array.isArray(object.links) ? object.links : [];
  const groupLinks = rows.flatMap((candidate, index) => {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) return [];
    const link = footerLink(
      candidate as Record<string, unknown>,
      index,
      navigationById,
      bootstrap,
      language,
      section.id
    );
    return link ? [link] : [];
  });
  const text =
    typeof object.text === "string"
      ? object.text.trim()
      : object.text && typeof object.text === "object" && !Array.isArray(object.text)
        ? localizedString(language, object.text as { ar?: string; en?: string })
        : "";

  return html || groupLinks.length || text
    ? { ...base, ...(html ? { html } : {}), links: groupLinks, ...(text ? { text } : {}) }
    : null;
}

function legacyFooterPlacement(value: JsonValue): "navigation" | "policy" {
  if (!value || typeof value !== "object" || Array.isArray(value)) return "navigation";
  return (value as Record<string, unknown>).placement === "policy" ? "policy" : "navigation";
}

type FooterReference = ReturnType<typeof resolvePublicFooterContent>["data"]["socialLinks"][number];

export function contactNavigation(
  site: PublicBootstrap,
  language: SupportedLanguage,
  media: ReadonlyMap<string, PublicMedia>
) {
  return flattenNavigation(
    navigationTree(site.navigation, site.externalLinks, language, media, "")
  );
}

function footerReferences(
  references: readonly FooterReference[],
  externalLinks: PublicExternalLink[],
  language: SupportedLanguage,
  mediaById: ReadonlyMap<string, PublicMedia>
): ShellFooterExternalLink[] {
  return references.flatMap((reference) => {
    const link = externalShellLink(reference, externalLinks, language, "footer");
    if (!link) return [];
    return [
      {
        ...link,
        iconMedia: selectPublicMedia(mediaById, {
          language,
          mediaId: reference.iconMediaId,
          required: false,
          usage: "decorative"
        })
      }
    ];
  });
}

// A standalone block preview has no shell. Project only the social references
// through the same visibility, media and destination checks as the full footer.
export function contactSocialLinks(
  bootstrap: PublicBootstrap,
  language: SupportedLanguage,
  mediaById: ReadonlyMap<string, PublicMedia>,
  extraKeys: readonly string[]
) {
  const references = stableOrder(bootstrap.footer).flatMap((section) => {
    if (!isVisible(language, section)) return [];
    const resolved = resolvePublicFooterContent(
      language === "ar" ? section.contentAr : section.contentEn
    );
    return resolved.issues.length ? [] : resolved.data.socialLinks;
  });
  const extras = extraKeys.map((externalLinkKey) => ({
    id: externalLinkKey,
    externalLinkKey,
    label: { ar: "", en: "" }
  }));
  const seen = new Set<string>();
  return footerReferences(
    [...references, ...extras],
    bootstrap.externalLinks,
    language,
    mediaById
  ).filter((link) => {
    if (seen.has(link.href)) return false;
    seen.add(link.href);
    return true;
  });
}

function structuredFooter(
  accumulator: FooterAccumulator,
  section: PublicFooterSection,
  value: JsonValue,
  navigationById: ReadonlyMap<string, ShellNavigationItem>,
  bootstrap: PublicBootstrap,
  language: SupportedLanguage,
  mediaById: ReadonlyMap<string, PublicMedia>,
  defaultProfile?: string | null
) {
  const { externalLinks } = bootstrap;
  const resolved = resolvePublicFooterContent(value);
  if (resolved.issues.length) return false;
  const data = resolved.data;

  const brandDescription = data.brandDescription
    ? localizedString(language, data.brandDescription)
    : "";
  if (brandDescription && !accumulator.structuredBrandDescription) {
    accumulator.structuredBrandDescription = brandDescription;
  }

  accumulator.groups.push(
    ...data.navigationGroups.flatMap((group) => {
      const normalized = structuredGroup(group, navigationById, bootstrap, language);
      return normalized ? [normalized] : [];
    })
  );
  accumulator.policyGroups.push(
    ...data.policyGroups.flatMap((group) => {
      const normalized = structuredGroup(group, navigationById, bootstrap, language);
      return normalized ? [normalized] : [];
    })
  );
  accumulator.contacts.push(
    ...data.contactValues.flatMap((contact) => {
      const label = localizedString(language, contact.label);
      const contactValue = localizedString(language, contact.value);
      return contactValue ? [{ id: contact.id, label, value: contactValue }] : [];
    })
  );

  accumulator.socialLinks.push(
    ...footerReferences(data.socialLinks, externalLinks, language, mediaById)
  );
  accumulator.platformLinks.push(
    ...footerReferences(data.platformLinks, externalLinks, language, mediaById)
  );

  if (!accumulator.companyProfile && data.companyProfile) {
    const selected = mediaById.get(data.companyProfile.mediaId);
    const media =
      selected?.mimeType === "application/pdf" ? selected : mediaById.get(defaultProfile ?? "");
    const href = media?.mimeType === "application/pdf" ? resolvePublicMediaUrl(media.url) : null;
    const label = localizedString(language, data.companyProfile.label);
    if (href && label && media) {
      accumulator.companyProfile = {
        href,
        id: `${section.id}-company-profile`,
        kind: "external",
        label,
        openInNewTab: false,
        tracking: {
          eventName: "company_profile_download_click",
          eventParams: { mediaId: media.id, placement: "footer" }
        }
      };
    }
  }

  return true;
}

function footerModel(
  bootstrap: PublicBootstrap,
  language: SupportedLanguage,
  navigation: ShellNavigationItem[],
  mediaById: ReadonlyMap<string, PublicMedia>
): ShellFooterModel {
  const brandingDescription = localizedString(language, {
    ar: bootstrap.branding?.footerDescriptionAr ?? bootstrap.branding?.brandShortDescriptionAr,
    en: bootstrap.branding?.footerDescriptionEn ?? bootstrap.branding?.brandShortDescriptionEn
  });
  const accumulator: FooterAccumulator = {
    brandDescription: null,
    companyProfile: null,
    contacts: [],
    groups: [],
    platformLinks: [],
    policyGroups: [],
    socialLinks: [],
    structuredBrandDescription: null
  };
  const navigationById = flattenNavigation(navigation);

  for (const section of stableOrder(bootstrap.footer).filter((item) => isVisible(language, item))) {
    const value = language === "ar" ? section.contentAr : section.contentEn;
    const usedStructured = structuredFooter(
      accumulator,
      section,
      value,
      navigationById,
      bootstrap,
      language,
      mediaById,
      bootstrap.branding?.companyProfileMediaId
    );
    if (usedStructured) continue;

    const legacy = legacyFooterGroup(section, value, navigationById, bootstrap, language);
    if (legacy) {
      const target = legacyFooterPlacement(value) === "policy" ? "policyGroups" : "groups";
      accumulator[target].push(legacy);
    }
  }

  const { structuredBrandDescription, ...footer } = accumulator;
  return {
    ...footer,
    brandDescription: structuredBrandDescription || brandingDescription || null
  };
}

function isThemeAction(action: PublicBootstrap["header"]["actions"][number]) {
  const identifier = `${action.id} ${action.externalLinkKey}`.toLocaleLowerCase("en");
  const identifierTokens = identifier.split(/[^a-z0-9]+/).filter(Boolean);
  if (identifierTokens.some((token) => token === "dark" || token === "theme")) return true;

  const english = action.label.en.trim().toLocaleLowerCase("en");
  const arabic = action.label.ar.trim();
  return (
    english === "dark" ||
    english === "dark mode" ||
    english === "theme" ||
    arabic === "داكن" ||
    arabic === "مظلم" ||
    arabic === "الوضع الداكن"
  );
}

function headerActions(bootstrap: PublicBootstrap, language: SupportedLanguage) {
  return (bootstrap.header.actions ?? []).flatMap((action): ShellHeaderAction[] => {
    if (isThemeAction(action)) return [];
    if (
      !isVisible(language, {
        visibleInAr: action.visibility.ar,
        visibleInEn: action.visibility.en
      })
    ) {
      return [];
    }

    const link = action.externalLinkKey
      ? externalByKey(bootstrap.externalLinks, action.externalLinkKey, language)
      : undefined;
    const destination = resolvePublicCtaDestination({
      defaultLanguage: bootstrap.defaultLanguage,
      externalLinkKey: action.externalLinkKey,
      externalLinks: bootstrap.externalLinks,
      language,
      link: action.link,
      pageId: action.pageId,
      routeCatalogue: bootstrap.routeCatalogue
    });
    const label = localizedString(
      language,
      action.label,
      localizedString(language, { ar: link?.labelAr, en: link?.labelEn })
    );
    if (!destination || !label) return [];
    return [
      {
        ...(destination.externalLinkKey
          ? {
              externalLinkKey: destination.externalLinkKey,
              tracking: tracking(destination.externalLinkKey, "header")
            }
          : {}),
        ...(action.buttonStyle ? { buttonStyle: action.buttonStyle } : {}),
        emphasis: action.emphasis,
        href: destination.href,
        id: action.id,
        kind: destination.kind,
        label,
        openInNewTab: destination.newTab
      }
    ];
  });
}

export function buildPublicShellModel(
  bootstrap: PublicBootstrap,
  language: SupportedLanguage,
  page: PublicPage,
  mediaById: ReadonlyMap<string, PublicMedia>,
  options: { languageSwitchHref?: string } = {}
) {
  const navigation = navigationTree(
    bootstrap.navigation,
    bootstrap.externalLinks,
    language,
    mediaById,
    page.id
  );
  const alternateLanguage = language === "ar" ? "en" : "ar";
  const alternateHomeHref =
    alternateLanguage === bootstrap.defaultLanguage ? "/" : `/${alternateLanguage}`;
  const defaultLanguageSwitchHref = hasPagePurpose(page, "NOT_FOUND")
    ? alternateHomeHref
    : pagePath(page, alternateLanguage, bootstrap.defaultLanguage);
  const uiText = localizedUiText(language);
  const brandName = localizedString(
    language,
    { ar: bootstrap.branding?.brandNameAr, en: bootstrap.branding?.brandNameEn },
    "Taskedin"
  );

  return {
    brand: {
      homeHref: language === bootstrap.defaultLanguage ? "/" : `/${language}`,
      name: brandName
    },
    direction: languageDirection(language),
    footer: footerModel(bootstrap, language, navigation, mediaById),
    header: {
      actions: headerActions(bootstrap, language),
      bannerTextColor: bootstrap.header.bannerTextColor,
      bannerBackgroundColor: bootstrap.header.bannerBackgroundColor,
      marketingBannerText: bootstrap.header.bannerText?.[language]?.trim() || null,
      mobileMenuLabel:
        localizedString(language, bootstrap.header.mobileMenuLabel) ||
        (language === "ar" ? "القائمة" : "Menu")
    },
    labels: {
      backdrop: uiText.backdrop,
      closeBanner: uiText.closeBanner,
      closeMenu: uiText.closeMenu,
      primaryNavigation: uiText.primaryNavigation
    },
    language,
    languageSwitch: {
      ariaLabel: uiText.languageSwitch,
      href: options.languageSwitchHref ?? defaultLanguageSwitchHref,
      label: alternateLanguage === "ar" ? "AR" : "EN",
      language: alternateLanguage,
      tracking: {
        eventName: "language_switch_click",
        eventParams: { from: language, to: alternateLanguage }
      }
    },
    // Header-only removals can leave a top-level destination in use by the footer.
    navigation: navigation.filter((item) => !isFooterOnlyNavigationItem(item))
  };
}

export type PublicShellModel = ReturnType<typeof buildPublicShellModel>;
