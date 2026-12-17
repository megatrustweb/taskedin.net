const officialStoreBadges = {
  "app-store": {
    className: "home-store-badge-artwork--app-store",
    height: 40,
    src: "/brand/store-badges/download-on-the-app-store.svg",
    width: 120
  },
  "google-play": {
    className: "home-store-badge-artwork--google-play",
    height: 40,
    src: "/brand/store-badges/get-it-on-google-play.png",
    width: 103
  }
} as const;

export type OfficialStore = keyof typeof officialStoreBadges;

export function OfficialStoreBadge({
  alt,
  store
}: Readonly<{ alt: string; store: OfficialStore }>) {
  const badge = officialStoreBadges[store];
  return (
    <img
      alt={alt}
      className={`home-store-badge-artwork ${badge.className}`}
      decoding="async"
      dir="ltr"
      height={badge.height}
      loading="lazy"
      src={badge.src}
      width={badge.width}
    />
  );
}
