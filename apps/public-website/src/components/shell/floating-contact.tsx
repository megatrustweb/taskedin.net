import { MessagesSquare, Phone, Send, X } from "lucide-react";
import type { CSSProperties } from "react";
import { BlockIcon } from "../ui/block-icon";
import { FooterSocialIcon } from "../ui/footer-social-icon";
import { CmsLink } from "../ui/cms-link";
import { contactChannels, type ContactChannel, type ContactProps } from "./contact-channels";
import styles from "./floating-contact.module.css";

// Offsets from the trigger centre. Uneven arcs leave the native popover's
// empty space click-through and keep the keyboard order stable on every visit.
const closeArc = [
  [4, 89],
  [66, 65],
  [94, 2]
];
const outerArc = [
  [12, 161],
  [79, 143],
  [131, 99],
  [158, 38]
];
const farArc = [
  [1, 223],
  [60, 212],
  [119, 194],
  [170, 157],
  [207, 104],
  [222, 46]
];

function positions(count: number) {
  if (count === 2)
    return [
      [9, 84],
      [85, 26]
    ];
  if (count === 4) return [...closeArc, [67, 144]];
  if (count === 5) return [...closeArc, [52, 146], [141, 85]];
  if (count === 6) return [...closeArc, [28, 154], [111, 121], [158, 44]];
  return [...closeArc, ...outerArc, ...farArc];
}

const brands = {
  facebook: { host: "facebook.com", ink: "#0866ff" },
  instagram: { host: "instagram.com", ink: "#e1306c" },
  linkedin: { host: "linkedin.com", ink: "#0a66c2" },
  tiktok: { host: "tiktok.com", ink: "#101010" },
  twitter: { host: "twitter.com", ink: "#1d9bf0" },
  youtube: { host: "youtube.com", ink: "#ff0033" },
  whatsapp: { host: "whatsapp.com", ink: "#25d366" },
  telegram: { host: "t.me", ink: "#229ed9" }
} as const;

function contactBrand(link: ContactChannel) {
  if (link.kind !== "external" || link.iconMedia) return;
  const host = new URL(link.href).hostname;
  if (host === "wa.me") return "whatsapp";
  if (host === "youtu.be") return "youtube";
  const keys = Object.keys(brands) as (keyof typeof brands)[];
  return (
    keys.find((key) => host === brands[key].host || host.endsWith("." + brands[key].host)) ??
    keys.find((key) => key === link.externalLinkKey?.toLowerCase())
  );
}

function ChannelIcon({
  item,
  brand
}: {
  item: ContactChannel;
  brand: ReturnType<typeof contactBrand>;
}) {
  if (item.iconKey) return <BlockIcon iconKey={item.iconKey} />;
  if (item.iconMedia) return <FooterSocialIcon link={item} />;
  if (item.kind === "internal" || brand === "telegram") return <Send aria-hidden />;
  if (brand === "whatsapp") return <Phone aria-hidden />;
  if (brand === "youtube" || brand === "twitter")
    return <span aria-hidden className={styles.mask} />;
  return <FooterSocialIcon link={brand ? { ...item, externalLinkKey: brand } : item} />;
}

export function FloatingContact(props: Readonly<ContactProps>) {
  const model = contactChannels(props);
  if (!model) return null;
  const { label, ordered } = model;
  const offsets = positions(ordered.length);
  return (
    <div
      className={styles.dock}
      data-contact-dock=""
      data-dev={process.env.NODE_ENV === "development" || undefined}
    >
      <button
        className={styles.toggle}
        aria-label={label}
        popoverTarget="site-quick-contact"
        type="button"
      >
        <MessagesSquare size={28} strokeWidth={1.9} aria-hidden />
        <X size={26} aria-hidden />
      </button>
      <nav className={styles.menu} popover="auto" id="site-quick-contact" aria-label={label}>
        {ordered.some((item) => contactBrand(item) === "instagram") && (
          <svg width="0" height="0" aria-hidden focusable="false">
            <defs>
              <linearGradient id="contact-instagram" x1="0" x2="0.8" y1="1" y2="0">
                <stop stopColor="#ffb436" />
                <stop offset=".45" stopColor="#f2295b" />
                <stop offset="1" stopColor="#8034bb" />
              </linearGradient>
            </defs>
          </svg>
        )}
        {ordered.map((item, index) => {
          const [x, y] = offsets[index]!;
          const brand = contactBrand(item);
          const content = (
            <>
              <span className={styles.icon} aria-hidden>
                <ChannelIcon item={item} brand={brand} />
              </span>
              <span className={styles.tip}>
                <bdi>{item.label}</bdi>
              </span>
            </>
          );
          return (
            <div
              key={item.id}
              className={styles.channel}
              data-contact-brand={brand}
              style={
                {
                  "--dx": x,
                  "--dy": y,
                  "--i": index,
                  "--column": index % 5,
                  "--row": Math.floor(index / 5),
                  "--ink": brand ? brands[brand].ink : undefined,
                  ...(brand === "tiktok" && { "--cyan": "#25f4ee", "--red": "#fe2c55" })
                } as CSSProperties
              }
            >
              {item.kind === "external" ? (
                <CmsLink
                  state="enabled"
                  variant="text"
                  kind="external"
                  href={item.href}
                  newTab={item.openInNewTab}
                  tracking={
                    item.tracking && {
                      ...item.tracking,
                      eventParams: { ...item.tracking.eventParams, placement: "floating_contact" }
                    }
                  }
                >
                  {content}
                </CmsLink>
              ) : (
                <CmsLink state="enabled" variant="text" kind="internal" href={item.href}>
                  {content}
                </CmsLink>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );
}
