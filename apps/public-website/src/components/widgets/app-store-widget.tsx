import {
  configText,
  contentText,
  hasHeading,
  HomeWidgetFrame,
  selectedExternalLinks,
  WidgetActions,
  WidgetHeading,
  WidgetMedia
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";
import { CmsLink } from "../ui/cms-link";
import { DownloadQr } from "./download-qr";
import { MobileShowcaseMedia } from "../interaction/mobile-showcase-media.client";
import { StoreFallingRaysLoader } from "../interaction/background-islands.client";
import { OfficialStoreBadge } from "../ui/official-store-badge";
import { appDownloadTrackingUrl } from "../../lib/app-download";

function StoreBadgeActions({
  links,
  widget
}: Readonly<{
  links: ReturnType<typeof selectedExternalLinks>;
  widget: WidgetBlockProps["widget"];
}>) {
  const stores = [
    { key: "app_store", field: "appStoreExternalLinkKey", artwork: "app-store" },
    { key: "google_play", field: "googlePlayExternalLinkKey", artwork: "google-play" }
  ] as const;
  const badges = stores.flatMap(({ key, field, artwork }) => {
    const linkKey = configText(widget.config, field) || key;
    const selected = links.find(({ link }) => link.key === linkKey && link.isActive !== false);
    return selected ? [{ key, artwork, ...selected }] : [];
  });
  if (!badges.length) return null;

  return (
    <div className="home-store-badges home-store-badges--official">
      {badges.map(({ key, artwork, link, label }) => (
        <CmsLink
          href={link.url ?? ""}
          kind="external"
          key={key}
          newTab={link.openInNewTab === true}
          state="enabled"
          tracking={{ eventName: `${key}_click`, eventParams: { key } }}
          variant="text"
        >
          <OfficialStoreBadge alt={label} store={artwork} />
        </CmsLink>
      ))}
    </div>
  );
}

export function AppStoreWidget(props: Readonly<WidgetBlockProps>) {
  const { language, mediaById, widget } = props;
  if (
    widget.presentation.dispatch !== "home" ||
    widget.presentation.value.widgetKey !== "app_store_links"
  ) {
    return null;
  }
  const preset = widget.presentation.value.preset;
  const links = selectedExternalLinks(props);
  const brand = props.bootstrap?.branding;
  const logoId = [brand?.lightLogoMediaId, brand?.primaryLogoMediaId, brand?.darkLogoMediaId].find(
    (id) => id && mediaById.has(id)
  );
  const mediaId = configText(widget.config, "mediaId", "imageMediaId");
  if (!hasHeading(widget) && links.length === 0 && !mediaId) return null;

  return (
    <HomeWidgetFrame
      className={preset === "mobileShowcase" ? "home-mobile-showcase" : "home-store-download"}
      maskMark={
        preset === "storeDownload" ? (
          logoId ? (
            <WidgetMedia
              decorative
              language={language}
              mediaById={mediaById}
              mediaId={logoId}
              sizes="(max-width: 599px) 142px, 170px"
            />
          ) : (
            <span>Taskedin</span>
          )
        ) : null
      }
      headingId={`${widget.id}-heading`}
      widget={widget}
      width="full"
    >
      {preset === "mobileShowcase" ? (
        <div className="home-app-layout home-app-layout--mobile-showcase">
          <MobileShowcaseMedia>
            <WidgetMedia
              fallbackAlt={contentText(widget, "mediaAlt", "title")}
              language={language}
              mediaById={mediaById}
              mediaId={mediaId}
              required
              sizes="(max-width: 839px) 58vw, 240px"
            />
          </MobileShowcaseMedia>
          <div className="home-app-layout__copy">
            <WidgetHeading widget={widget} />
            <StoreBadgeActions links={links} widget={widget} />
          </div>
          <MobileDownloadQr {...props} />
        </div>
      ) : (
        <>
          {!widget.sectionBackground?.decorations && (
            <div aria-hidden="true" className="home-store-download__backdrop">
              <StoreFallingRaysLoader
                intensity={widget.presentation.value.intensity}
                sectionMotion={widget.presentation.value.motion}
              />
            </div>
          )}
          <div className="home-app-layout home-app-layout--store-download">
            <div className="home-store-download__intro">
              <WidgetHeading widget={widget} />
              <WidgetActions {...props} />
            </div>
            <div className="home-app-layout__media">
              <WidgetMedia
                fallbackAlt={contentText(widget, "mediaAlt", "title")}
                language={language}
                mediaById={mediaById}
                mediaId={mediaId}
                required
                sizes="(max-width: 599px) 96vw, (max-width: 1199px) 90vw, 1200px"
              />
            </div>
          </div>
        </>
      )}
    </HomeWidgetFrame>
  );
}

function MobileDownloadQr({
  bootstrap,
  editorPreview,
  language,
  page,
  widget
}: Readonly<WidgetBlockProps>) {
  const label = contentText(widget, "qrLabel");
  const description = contentText(widget, "qrDescription");
  // Library and Template sections have no published page-widget ID for download tracking.
  if (editorPreview && !page.publishedAt) {
    return (
      <div className="download-qr" data-preview-qr="true">
        {label ? <strong>{label}</strong> : null}
        {description ? <small>{description}</small> : null}
        <small>
          {language === "ar"
            ? "يظهر رمز الاستجابة السريعة عند نشر الصفحة."
            : "The QR code appears when the page is published."}
        </small>
      </div>
    );
  }
  return (
    <DownloadQr
      description={description}
      label={label}
      url={appDownloadTrackingUrl(bootstrap.siteSettings?.siteUrl, widget.id)}
    />
  );
}
