import { blockButtonStyle } from "@taskedin/shared-types-validation/button-styles";
import Image from "next/image";

import { resolvePublicMediaUrl } from "../../lib/public-media";
import { TASKEDIN_FAVICON_PATH } from "../../lib/site-metadata";
import {
  ActionLink,
  configText,
  contentText,
  hasHeading,
  HomeWidgetFrame,
  isSafeActionHref,
  WidgetHeading,
  WidgetMedia
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

export function CompanyProfileWidget({
  bootstrap,
  language,
  mediaById,
  widget
}: Readonly<WidgetBlockProps>) {
  const configuredUrl = configText(widget.config, "pdfUrl", "downloadUrl");
  const profileMediaId =
    configText(widget.config, "pdfMediaId") ||
    bootstrap.branding?.companyProfileMediaId?.trim() ||
    "";
  const profileMedia = profileMediaId ? mediaById.get(profileMediaId) : undefined;
  const href = (profileMedia ? resolvePublicMediaUrl(profileMedia.url) : "") || configuredUrl || "";
  const label = contentText(widget, "buttonLabel", "primaryCtaLabel", "ctaLabel");
  const faviconMediaId = bootstrap.branding?.faviconMediaId?.trim() ?? "";
  const backgroundMediaId = configText(widget.config, "backgroundMediaId");
  if (!hasHeading(widget) && (!label || !isSafeActionHref(href))) return null;
  return (
    <HomeWidgetFrame
      className="home-company-profile"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      {backgroundMediaId && !widget.sectionBackground?.decorations ? (
        <div className="home-company-profile__background" aria-hidden="true">
          <WidgetMedia
            decorative
            language={language}
            mediaById={mediaById}
            mediaId={backgroundMediaId}
            sizes="100vw"
          />
        </div>
      ) : null}
      <div className="home-company-profile__content">
        <div className="home-company-profile__intro">
          <div className="home-company-profile__brand-mark" aria-hidden="true">
            {faviconMediaId ? (
              <WidgetMedia
                decorative
                language={language}
                mediaById={mediaById}
                mediaId={faviconMediaId}
                sizes="48px"
              />
            ) : (
              <Image alt="" height={48} src={TASKEDIN_FAVICON_PATH} width={50} />
            )}
          </div>
          <WidgetHeading widget={widget} />
        </div>
        <div className="home-widget__actions home-company-profile__actions">
          <ActionLink
            buttonStyle={blockButtonStyle(widget.config, "primary")}
            eventName="company_profile_download_click"
            href={href}
            includeLabelEventParam={false}
            label={label}
            newTab
            variant="primary"
          />
        </div>
      </div>
    </HomeWidgetFrame>
  );
}
