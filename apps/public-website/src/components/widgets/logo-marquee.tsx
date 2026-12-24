import {
  Aperture,
  Boxes,
  CircleDot,
  CloudSun,
  Compass,
  Hexagon,
  Mountain,
  Orbit,
  Sparkles,
  Waves,
  type LucideIcon
} from "lucide-react";
import type { CSSProperties } from "react";

import { LogoMetricCounter } from "../interaction/logo-metric-counter.client";
import { WidgetMedia } from "./home-widget-helpers";
import type { WidgetBlockProps } from "./widget-types";

export type LogoMarqueeItem = {
  hideLabel?: boolean;
  iconKey: string;
  key: string;
  label: string;
  mediaId: string;
  tone: string;
};

export type LogoMarqueeMetric = {
  id: string;
  label: string;
  prefix: string;
  suffix: string;
  value: number;
};

const logoIcons: Record<string, LucideIcon> = {
  aperture: Aperture,
  boxes: Boxes,
  circle: CircleDot,
  cloud: CloudSun,
  compass: Compass,
  hexagon: Hexagon,
  mountain: Mountain,
  orbit: Orbit,
  sparkles: Sparkles,
  waves: Waves
};

function LogoCard({
  duplicate,
  language,
  logo,
  mediaById
}: Readonly<{
  duplicate: boolean;
  language: WidgetBlockProps["language"];
  logo: LogoMarqueeItem;
  mediaById: WidgetBlockProps["mediaById"];
}>) {
  const Icon = Object.hasOwn(logoIcons, logo.iconKey) ? logoIcons[logo.iconKey] : undefined;
  const imageOnly = logo.hideLabel && Boolean(logo.mediaId);
  return (
    <div
      className="home-logo-card"
      data-image-only={imageOnly || undefined}
      data-logo-tone={logo.tone || undefined}
      style={
        /^#[0-9a-f]{6}$/i.test(logo.tone)
          ? ({ "--home-logo-mark": logo.tone } as CSSProperties)
          : undefined
      }
      role={duplicate ? undefined : "listitem"}
    >
      {logo.mediaId ? (
        <WidgetMedia
          fallbackAlt={logo.label}
          language={language}
          mediaById={mediaById}
          mediaId={logo.mediaId}
          sizes={imageOnly ? "188px" : "44px"}
        />
      ) : Icon ? (
        <Icon aria-hidden="true" className="home-logo-card__mark" strokeWidth={1.8} />
      ) : null}
      {logo.label && !imageOnly ? (
        <span className={logo.hideLabel && Icon ? "sr-only" : "home-logo-card__name"}>
          {logo.label}
        </span>
      ) : null}
    </div>
  );
}

function LogoMarqueeRow({
  label,
  language,
  logos,
  mediaById,
  reverse
}: Readonly<{
  label: string;
  language: WidgetBlockProps["language"];
  logos: LogoMarqueeItem[];
  mediaById: WidgetBlockProps["mediaById"];
  reverse: boolean;
}>) {
  return (
    <div
      aria-label={label}
      className="home-logo-marquee"
      data-marquee-direction={reverse ? "reverse" : "forward"}
      role="region"
      tabIndex={0}
    >
      <div className="home-logo-marquee__track">
        {[0, 1, 2].map((copyIndex) => {
          const duplicate = copyIndex > 0;
          return (
            <div
              aria-hidden={duplicate || undefined}
              className="home-logo-marquee__group"
              key={duplicate ? `duplicate-${copyIndex}` : "original"}
              role={duplicate ? undefined : "list"}
            >
              {logos.map((logo) => (
                <LogoCard
                  duplicate={duplicate}
                  key={`${duplicate ? `duplicate-${copyIndex}` : "original"}-${logo.key}`}
                  language={language}
                  logo={logo}
                  mediaById={mediaById}
                />
              ))}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LogoMarquee({
  language,
  logoGap,
  logos,
  mediaById,
  metrics,
  metricsLabel
}: Readonly<{
  language: WidgetBlockProps["language"];
  logos: LogoMarqueeItem[];
  mediaById: WidgetBlockProps["mediaById"];
  metrics: LogoMarqueeMetric[];
  logoGap?: number;
  metricsLabel: string;
}>) {
  const splitIndex = Math.max(1, Math.ceil(logos.length / 2));
  const rows = [logos.slice(0, splitIndex), logos.slice(splitIndex)];
  const labels =
    language === "ar"
      ? ["الصف الأول من شعارات المؤسسات", "الصف الثاني من شعارات المؤسسات"]
      : ["First organization logo row", "Second organization logo row"];

  return (
    <div
      className="home-logo-rail__tracks"
      style={logoGap ? ({ "--logo-rail-gap": `${logoGap}px` } as CSSProperties) : undefined}
    >
      {rows[0]!.length > 0 ? (
        <LogoMarqueeRow
          label={labels[0]!}
          language={language}
          logos={rows[0]!}
          mediaById={mediaById}
          reverse={false}
        />
      ) : null}
      {metrics.length > 0 ? (
        <dl aria-label={metricsLabel} className="home-logo-metrics">
          {metrics.map((metric) => (
            <div className="home-logo-metric" key={metric.id}>
              <dt>{metric.label}</dt>
              <dd>
                <LogoMetricCounter language={language} {...metric} />
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {rows[1]!.length > 0 ? (
        <LogoMarqueeRow
          label={labels[1]!}
          language={language}
          logos={rows[1]!}
          mediaById={mediaById}
          reverse
        />
      ) : null}
    </div>
  );
}
