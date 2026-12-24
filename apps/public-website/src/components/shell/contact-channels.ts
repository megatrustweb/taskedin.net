import { resolvePublicFooterContent } from "@taskedin/shared-types-validation";
import { pagePathById } from "../../lib/i18n";
import { buildPublicMediaMap, selectPublicMedia } from "../../lib/public-media";
import {
  contactNavigation,
  contactSocialLinks,
  footerLink,
  type ShellFooterExternalLink
} from "../../lib/public-shell-model";
import type { PublicBootstrap, SupportedLanguage } from "../../lib/types";

export interface ContactProps {
  site: PublicBootstrap;
  language: SupportedLanguage;
  socials?: ShellFooterExternalLink[];
  mediaById?: ReturnType<typeof buildPublicMediaMap>;
  maintenance?: boolean;
}

export type ContactChannel = ShellFooterExternalLink & { iconKey?: string };

export function contactChannels({ site, language, socials, maintenance, mediaById }: ContactProps) {
  const visible = language === "ar" ? "visibleInAr" : "visibleInEn";
  const owner = site.footer
    ?.filter((row) => row[visible] !== false)
    .sort((a, b) => (a.ordering ?? 0) - (b.ordering ?? 0))
    .map((row) => (language === "ar" ? row.contentAr : row.contentEn))
    .find((doc) => doc && typeof doc === "object" && !Array.isArray(doc) && doc.version === 1);
  if (!owner) return;
  const config = resolvePublicFooterContent(owner);
  const options = config.data.floatingContact;
  if (config.issues.length || options?.enabled === false) return;
  const label = options?.label?.trim() || (language === "ar" ? "تواصل معنا" : "Get in touch");
  const path =
    !maintenance && site.contactPageId
      ? pagePathById(site.contactPageId, site.routeCatalogue, language, site.defaultLanguage)
      : null;
  const media = mediaById ?? buildPublicMediaMap(site.media);
  const defaults = new Map<string, ShellFooterExternalLink>();
  if (path)
    defaults.set("@contact", {
      id: "@contact",
      label: language === "ar" ? "اتصل بنا" : "Contact us",
      href: path,
      kind: "internal",
      openInNewTab: false,
      iconMedia: null
    });
  for (const item of socials ?? contactSocialLinks(site, language, media, []))
    defaults.set(item.id, item);
  const links = new Map<string, ContactChannel>();
  if (options?.items) {
    const navigation = options.items.some((item) => item.navigationItemId)
      ? contactNavigation(site, language, media)
      : new Map();
    for (const [index, item] of options.items.entries()) {
      const base = item.useDefault
        ? defaults.get(item.id)
        : footerLink(
            { ...item, label: item.label?.trim() || undefined },
            index,
            navigation,
            site,
            language,
            "floating_contact"
          );
      if (!base || (maintenance && base.kind === "internal")) continue;
      const iconMedia = item.iconMediaId
        ? selectPublicMedia(media, {
            language,
            mediaId: item.iconMediaId,
            required: false,
            usage: "decorative"
          })
        : item.useDefault && !item.iconKey
          ? (defaults.get(item.id)?.iconMedia ?? null)
          : null;
      links.set(item.id, {
        ...base,
        label: item.label?.trim() || base.label,
        iconMedia,
        iconKey: item.iconKey
      });
    }
  } else {
    for (const [id, item] of defaults) links.set(id, item);
  }
  const seen = new Set<string>();
  const ordered = [...new Set([...(options?.order ?? []), ...links.keys()])].flatMap((id) => {
    const item = links.get(id);
    if (!item || options?.hidden?.includes(id) || seen.has(item.href)) return [];
    seen.add(item.href);
    return [item];
  });
  return ordered.length ? { label, ordered: ordered.slice(0, 13) } : undefined;
}
