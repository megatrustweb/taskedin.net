import { isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import { isTrustpilotProfileUrl } from "@taskedin/shared-types-validation/public-url-sanitizers";
import { deviceHeroOrder } from "@taskedin/shared-types-validation/public-widget-presentation-values";
import { ArrowRight, Star } from "lucide-react";
import { Fragment } from "react";

import { BlockIcon } from "../ui/block-icon";
import { ChecklistMark } from "../ui/checklist-mark";
import {
  ActionLink,
  configText,
  contentItems,
  contentText,
  hasRenderableWidgetMedia,
  itemObject,
  itemText,
  resolveExternalDestination,
  WidgetMedia
} from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

export function inlineBenefits(
  { widget, mediaById, language }: Readonly<WidgetBlockProps>,
  placement: "hero" | "banner"
) {
  const { config } = widget;
  if (placement === "hero" && config.showBenefits === false) return null;
  const Fallback =
    config.listIcon === "star" ? Star : config.listIcon === "arrow" ? ArrowRight : ChecklistMark;
  const benefits = contentItems(widget, "benefits").flatMap((item) => {
    const label = typeof item === "string" ? item.trim() : itemText(item, "label");
    return label ? [{ label, row: itemObject(item) }] : [];
  });
  if (!benefits.length) return null;
  return (
    <ul className="home-cta__benefits">
      {(placement === "hero" ? benefits.slice(0, 3) : benefits).map(({ label, row }, index) => {
        const iconKey = configText(row, "iconKey");
        const mediaId = configText(row, "iconMediaId");
        const color = configText(row, "iconColor");
        return (
          <li key={configText(row, "id") || index}>
            {placement === "hero" || config.showListIcons !== false ? (
              <span
                aria-hidden="true"
                className="home-cta__icon"
                style={/^#[\da-f]{6}$/i.test(color) ? { color } : undefined}
              >
                {mediaId &&
                hasRenderableWidgetMedia({ mediaById, mediaId, language, fallbackAlt: label }) ? (
                  <WidgetMedia
                    decorative
                    fallbackAlt={label}
                    language={language}
                    mediaById={mediaById}
                    mediaId={mediaId}
                    sizes="17px"
                  />
                ) : isBlockIconKey(iconKey) ? (
                  <BlockIcon iconKey={iconKey} size={17} />
                ) : (
                  <Fallback size={17} />
                )}
              </span>
            ) : null}
            <span>{label}</span>
          </li>
        );
      })}
    </ul>
  );
}

export function DeviceHeroExtras(props: Readonly<WidgetBlockProps>) {
  const { bootstrap, widget, language } = props;
  const benefits = inlineBenefits(props, "hero");
  const { config } = widget;
  const key = configText(config, "trustpilotExternalLinkKey");
  const url = configText(config, "trustpilotUrl");
  const homepage = !key && !url;
  const destination = key
    ? resolveExternalDestination(bootstrap, language, key)
    : { href: homepage ? "https://www.trustpilot.com/" : url, newTab: true };
  // Check the resolved URL on every render. An administrator can replace or
  // retire an External Link independently of this section.
  const profile =
    config.showTrustpilot === true &&
    destination &&
    (homepage || isTrustpilotProfileUrl(destination.href))
      ? destination
      : null;
  const note = contentText(widget, "heroNote");
  const endorsement = config.showEvidence === true ? contentText(widget, "evidenceText") : "";
  const stars =
    typeof config.evidenceStars === "number" &&
    Number.isInteger(config.evidenceStars) &&
    config.evidenceStars > 0 &&
    config.evidenceStars <= 5
      ? config.evidenceStars
      : 0;
  const logos = endorsement
    ? contentItems(widget, "evidenceLogos")
        .slice(0, 5)
        .flatMap((item) => {
          const row = itemObject(item);
          const mediaId = configText(row, "mediaId");
          return mediaId &&
            hasRenderableWidgetMedia({
              mediaById: props.mediaById,
              mediaId,
              language,
              fallbackAlt: endorsement
            })
            ? [
                {
                  mediaId,
                  id: configText(row, "id") || mediaId,
                  fillCircle: row.fillCircle === true
                }
              ]
            : [];
        })
    : [];
  if (!profile && !benefits && !note && !endorsement) return null;
  const text = contentText(widget, "trustpilotLabel");
  const label =
    text ||
    (homepage
      ? language === "ar"
        ? "زيارة Trustpilot"
        : "Visit Trustpilot"
      : language === "ar"
        ? "اقرأ التقييمات على Trustpilot"
        : "Read reviews on Trustpilot");
  const rating =
    typeof config.trustpilotStars === "number" &&
    config.trustpilotStars >= 0 &&
    config.trustpilotStars <= 5
      ? config.trustpilotStars
      : 5;
  const groups = {
    benefits,
    trustpilot: profile ? (
      <ActionLink
        {...profile}
        label={label}
        variant="text"
        content={
          <>
            <span className="home-hero__review" dir="ltr">
              <span className="home-hero__review-brand" aria-hidden>
                Trustpilot
              </span>
              <span className={text ? "home-hero__review-copy" : "sr-only"} dir="auto">
                {label}
              </span>
              <span
                className="home-hero__review-stars"
                role="img"
                aria-label={language === "ar" ? rating + " من 5" : rating + " out of 5"}
              >
                {Array.from({ length: 5 }, (_, index) => (
                  <span
                    key={index}
                    data-fill={rating >= index + 1 ? "full" : rating > index ? "half" : "empty"}
                  />
                ))}
              </span>
            </span>
          </>
        }
      />
    ) : null,
    evidence: endorsement ? (
      <div className="home-hero__evidence">
        {logos.length > 0 ? (
          <div className="home-hero__logos">
            {logos.map(({ mediaId, id, fillCircle }) => (
              <span key={id} data-fill-circle={fillCircle || undefined}>
                <WidgetMedia
                  decorative
                  fallbackAlt={endorsement}
                  language={language}
                  mediaById={props.mediaById}
                  mediaId={mediaId}
                  resilient
                  sizes="44px"
                />
              </span>
            ))}
          </div>
        ) : null}
        <div>
          {stars ? (
            <span
              className="home-hero__stars"
              role="img"
              aria-label={language === "ar" ? stars + " من 5" : stars + " out of 5"}
            >
              {"★".repeat(stars)}
            </span>
          ) : null}
          <p>{endorsement}</p>
        </div>
      </div>
    ) : null
  };
  return (
    <div
      className="home-hero__extras"
      data-dense={Object.values(groups).filter(Boolean).length > 1 || undefined}
    >
      {note ? <p className="home-hero__note">{note}</p> : null}
      {deviceHeroOrder(config).map((group) => (
        <Fragment key={group}>{groups[group]}</Fragment>
      ))}
    </div>
  );
}
