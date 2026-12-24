import { managedRotatingTextAtStep } from "@taskedin/shared-types-validation/managed-rotating-text";
import { getImageProps } from "next/image";
import type { CSSProperties } from "react";

import { localizedString } from "../../lib/i18n";
import { TASKEDIN_FAVICON_PATH } from "../../lib/site-metadata";
import { IntegrationOrbit } from "../interaction/integration-orbit.client";
import { BlockIcon } from "../ui/block-icon";
import { ManagedText } from "../ui/managed-text";
import {
  configText,
  contentItems,
  contentText,
  focusedPresentation,
  hasRenderableWidgetMedia,
  hasHeading,
  HomeWidgetFrame,
  itemObject,
  itemText,
  WidgetActions,
  WidgetHeading,
  WidgetMedia
} from "./home-widget-helpers";
import { LogoMarquee, type LogoMarqueeItem, type LogoMarqueeMetric } from "./logo-marquee";
import type { WidgetBlockProps } from "./widget-types";

function integrationPosition(index: number, count: number): CSSProperties {
  const angle = (index / Math.max(1, count)) * Math.PI * 2 - Math.PI / 2;
  const radius = count > 8 ? (index % 2 === 0 ? 34 : 46) : count > 6 ? 42 : 40;
  return {
    "--integration-angle": `${(angle * 180) / Math.PI}deg`,
    "--integration-delay": `${index * -0.72}s`,
    "--integration-radius": `${radius}%`,
    "--integration-x": `${50 + Math.cos(angle) * radius}%`,
    "--integration-y": `${50 + Math.sin(angle) * radius}%`
  } as CSSProperties;
}

function IntegrationsOrbitWidget({
  bootstrap,
  language,
  mediaById,
  widget
}: Readonly<WidgetBlockProps>) {
  const presentation = focusedPresentation(widget);
  const integrations = contentItems(widget, "integrations").filter((item) => {
    const value = itemObject(item);
    return Boolean(itemText(item, "title", "name", "label") || configText(value, "mediaId"));
  });
  const mapLabel = contentText(widget, "mapLabel") || "Taskedin integration map";
  const hubName = configText(widget.content, "hubText");
  const plainHubName = hubName ? managedRotatingTextAtStep(hubName) : undefined;
  const hubLabel = contentText(widget, "hubLabel") || plainHubName || "Taskedin hub";
  const brandName = localizedString(
    language,
    {
      ar: bootstrap.branding?.brandNameAr,
      en: bootstrap.branding?.brandNameEn
    },
    "Taskedin"
  );
  const hubMediaId = [
    configText(widget.config, "hubMediaId"),
    bootstrap.branding?.faviconMediaId?.trim() ?? ""
  ].find(
    (mediaId) =>
      mediaId && hasRenderableWidgetMedia({ fallbackAlt: brandName, language, mediaById, mediaId })
  );

  if (!hasHeading(widget) && integrations.length === 0) return null;
  return (
    <HomeWidgetFrame
      className="home-integrations"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <div className="home-integrations__copy">
        <WidgetHeading widget={widget} />
        <WidgetActions bootstrap={bootstrap} language={language} widget={widget} />
      </div>
      <IntegrationOrbit intensity={presentation.intensity} sectionMotion={presentation.motion}>
        <figure className="home-integrations__map" data-integration-count={integrations.length}>
          <figcaption className="sr-only">{mapLabel}</figcaption>
          <div
            aria-hidden="true"
            className="home-integrations__ring home-integrations__ring--outer"
          />
          <div
            aria-hidden="true"
            className="home-integrations__ring home-integrations__ring--middle"
          />
          <div
            aria-hidden="true"
            className="home-integrations__ring home-integrations__ring--inner"
          />
          <div className="home-integrations__scene">
            <div className="home-integrations__spokes" aria-hidden="true">
              {integrations.map((item, index) => {
                const integration = itemObject(item);
                const id = configText(integration, "id") || `integration-${index + 1}`;
                return (
                  <span
                    className="home-integrations__spoke"
                    key={`spoke-${id}`}
                    style={integrationPosition(index, integrations.length)}
                  />
                );
              })}
            </div>
            <div className="home-integrations__nodes" role="list">
              {integrations.map((item, index) => {
                const integration = itemObject(item);
                const id = configText(integration, "id") || `integration-${index + 1}`;
                const title = itemText(item, "title", "name", "label");
                const mediaId = configText(integration, "mediaId");
                const iconKey = configText(integration, "iconKey");
                return (
                  <div
                    className="home-integrations__node"
                    data-integration-id={id}
                    key={id}
                    role="listitem"
                    style={integrationPosition(index, integrations.length)}
                  >
                    <span className="home-integrations__node-icon">
                      {mediaId &&
                      hasRenderableWidgetMedia({
                        fallbackAlt: title,
                        language,
                        mediaById,
                        mediaId
                      }) ? (
                        <WidgetMedia
                          fallbackAlt={title}
                          language={language}
                          mediaById={mediaById}
                          mediaId={mediaId}
                          sizes="48px"
                        />
                      ) : (
                        <BlockIcon fallback="plug" iconKey={iconKey} />
                      )}
                    </span>
                    {title ? <span className="home-integrations__node-label">{title}</span> : null}
                  </div>
                );
              })}
            </div>
            <div
              aria-label={hubLabel}
              className="home-integrations__hub"
              role="img"
              title={plainHubName}
            >
              {hubMediaId ? (
                <WidgetMedia
                  decorative
                  language={language}
                  mediaById={mediaById}
                  mediaId={hubMediaId}
                  preserveDecorativeSpace
                  resilient
                  sizes="120px"
                />
              ) : (
                <img
                  {...getImageProps({ alt: "", height: 96, src: TASKEDIN_FAVICON_PATH, width: 100 })
                    .props}
                />
              )}
              <span aria-hidden="true" className="home-integrations__hub-name" dir="auto">
                <ManagedText
                  text={hubName || "Tasked<highlight>in</highlight>"}
                  intensity={presentation.intensity}
                  sectionMotion={presentation.motion}
                />
              </span>
            </div>
          </div>
        </figure>
      </IntegrationOrbit>
    </HomeWidgetFrame>
  );
}

export function LogoGridWidget(props: Readonly<WidgetBlockProps>) {
  const { language, mediaById, widget } = props;
  if (focusedPresentation(widget).preset === "integrationsOrbit") {
    return <IntegrationsOrbitWidget {...props} />;
  }
  const logos: LogoMarqueeItem[] = contentItems(widget, "logos", "items").flatMap((logo, index) => {
    const label = itemText(logo, "label", "name", "title");
    const value = itemObject(logo);
    const image = configText(value, "mediaId", "imageMediaId");
    const mediaId =
      image && hasRenderableWidgetMedia({ fallbackAlt: label, language, mediaById, mediaId: image })
        ? image
        : "";
    if (!label && !mediaId) return [];
    return [
      {
        iconKey: configText(value, "iconKey"),
        hideLabel: widget.config.showLogoLabels === false || !label,
        key: configText(value, "id") || `${label || widget.id}-${index}`,
        label,
        mediaId,
        tone: configText(value, "tone")
      }
    ];
  });
  const metrics: LogoMarqueeMetric[] = contentItems(widget, "metrics").flatMap((metric, index) => {
    const value = itemObject(metric);
    const numericValue =
      typeof value.value === "number" ? value.value : Number.parseFloat(itemText(metric, "value"));
    const label = itemText(metric, "label", "title", "name");
    if (!Number.isFinite(numericValue) || numericValue < 0 || !label) return [];
    return [
      {
        id: configText(value, "id") || `metric-${index + 1}`,
        label,
        prefix: itemText(metric, "prefix"),
        suffix: itemText(metric, "suffix"),
        value: Math.min(9_999_999, Math.round(numericValue))
      }
    ];
  });
  if (!hasHeading(widget) && logos.length === 0 && metrics.length === 0) return null;
  const metricsLabel =
    contentText(widget, "metricsLabel") ||
    (language === "ar" ? "Taskedin بالأرقام" : "Taskedin product at a glance");
  return (
    <HomeWidgetFrame
      className="home-logo-rail"
      headingId={`${widget.id}-heading`}
      widget={widget}
      width="full"
    >
      <WidgetHeading widget={widget} />
      <LogoMarquee
        language={language}
        logoGap={
          typeof widget.config.logoGap === "number" && Number.isInteger(widget.config.logoGap)
            ? Math.min(160, Math.max(12, widget.config.logoGap))
            : 56
        }
        logos={logos}
        mediaById={mediaById}
        metrics={metrics}
        metricsLabel={metricsLabel}
      />
    </HomeWidgetFrame>
  );
}
