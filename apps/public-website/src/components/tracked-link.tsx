import Link from "next/link";
import type { MouseEventHandler } from "react";

type AnalyticsParams = Record<string, string | number | boolean | undefined>;

function serializedAnalyticsParams(params: AnalyticsParams | undefined) {
  if (!params) return undefined;
  const definedParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== undefined)
  );
  return Object.keys(definedParams).length > 0 ? JSON.stringify(definedParams) : undefined;
}

export function TrackedLink({
  ariaCurrent,
  ariaDescribedBy,
  children,
  className,
  eventName,
  eventParams,
  href,
  navigation,
  onClick,
  prefetch,
  rel,
  target
}: Readonly<{
  ariaCurrent?: "page";
  ariaDescribedBy?: string;
  children: React.ReactNode;
  className?: string;
  eventName: string;
  eventParams?: AnalyticsParams;
  href: string;
  navigation: "external" | "internal";
  onClick?: MouseEventHandler<HTMLAnchorElement>;
  prefetch?: false;
  rel?: string;
  target?: string;
}>) {
  const linkProps = {
    "aria-current": ariaCurrent,
    "aria-describedby": ariaDescribedBy,
    className,
    "data-analytics-event": eventName,
    "data-analytics-params": serializedAnalyticsParams(eventParams),
    href,
    onClick,
    rel,
    target
  };
  // Keep same-document anchors available to the delegated scroll handler and native navigation.
  return navigation === "internal" && !href.startsWith("#") ? (
    <Link {...linkProps} prefetch={prefetch}>
      {children}
    </Link>
  ) : (
    <a
      aria-current={ariaCurrent}
      aria-describedby={ariaDescribedBy}
      className={className}
      data-analytics-event={eventName}
      data-analytics-params={serializedAnalyticsParams(eventParams)}
      href={href}
      onClick={onClick}
      rel={rel}
      target={target}
    >
      {children}
    </a>
  );
}
