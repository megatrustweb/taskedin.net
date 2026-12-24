import type { BlockButtonStyle } from "@taskedin/shared-types-validation/button-styles";
import {
  sanitizePublicCtaInternalUrl,
  sanitizePublicHttpUrl
} from "@taskedin/shared-types-validation/public-url-sanitizers";
import Link from "next/link";
import type { ReactNode } from "react";

import { TrackedLink } from "../tracked-link";
import { buttonLabel, withButtonStyle } from "./button-style";
export { withButtonStyle };

type CmsLinkVariant = "primary" | "secondary" | "text";
type TrackingParams = Record<string, string | number | boolean | undefined>;

interface CmsLinkBase {
  buttonStyle?: BlockButtonStyle;
  ariaCurrent?: "page";
  ariaDescribedBy?: string;
  children?: ReactNode;
  variant?: CmsLinkVariant;
}

interface EnabledInternalCmsLink extends CmsLinkBase {
  href: unknown;
  kind: "internal";
  prefetch?: false;
  state: "enabled";
  tracking?: { eventName: string; eventParams?: TrackingParams };
}

interface EnabledExternalCmsLink extends CmsLinkBase {
  href: unknown;
  kind: "external";
  newTab?: boolean;
  state: "enabled";
  tracking?: { eventName: string; eventParams?: TrackingParams };
}

interface DisabledCmsLink extends CmsLinkBase {
  state: "disabled";
}

interface OmittedCmsLink {
  state: "omitted";
}

export type CmsLinkProps =
  | DisabledCmsLink
  | EnabledExternalCmsLink
  | EnabledInternalCmsLink
  | OmittedCmsLink;

export function PrimaryLetterSwapLabel({ label }: Readonly<{ label: string }>) {
  return (
    <>
      <span className="sr-only">{label}</span>
      <span aria-hidden="true" className="cms-link__letter-swap">
        <span className="cms-link__letter-face cms-link__letter-face--front">{label}</span>
        <span className="cms-link__letter-face cms-link__letter-face--back">{label}</span>
      </span>
    </>
  );
}

function linkContent(variant: CmsLinkVariant, children: ReactNode) {
  if (variant !== "primary" || (typeof children !== "string" && typeof children !== "number")) {
    return children;
  }
  return <PrimaryLetterSwapLabel label={String(children)} />;
}

export function CmsLink(props: Readonly<CmsLinkProps>) {
  if (props.state === "omitted") return null;

  const variant = props.variant ?? "text";
  const className = withButtonStyle(`cms-link cms-link--${variant}`, props.buttonStyle);
  const children =
    typeof props.children === "string"
      ? buttonLabel(props.children, props.buttonStyle)
      : props.children;
  if (props.state === "disabled") {
    return (
      <span aria-disabled="true" className={className} role="link">
        {children}
      </span>
    );
  }

  const href =
    props.kind === "internal"
      ? sanitizePublicCtaInternalUrl(props.href)
      : sanitizePublicHttpUrl(props.href);
  if (!href) return null;

  const newTab = props.kind === "external" && props.newTab === true;
  const rel = newTab ? "noopener noreferrer" : undefined;
  const target = newTab ? "_blank" : undefined;
  const content = linkContent(variant, children);
  if (props.tracking) {
    return (
      <TrackedLink
        ariaCurrent={props.ariaCurrent}
        ariaDescribedBy={props.ariaDescribedBy}
        className={className}
        eventName={props.tracking.eventName}
        eventParams={props.tracking.eventParams}
        href={href}
        navigation={props.kind}
        prefetch={props.kind === "internal" ? props.prefetch : undefined}
        rel={rel}
        target={target}
      >
        {content}
      </TrackedLink>
    );
  }

  const linkProps = {
    "aria-current": props.ariaCurrent,
    "aria-describedby": props.ariaDescribedBy,
    className,
    href,
    rel,
    target
  };
  // Fragment links belong to the current document and do not require a route transition.
  return props.kind === "internal" && !href.startsWith("#") ? (
    <Link {...linkProps} prefetch={props.prefetch}>
      {content}
    </Link>
  ) : (
    <a
      aria-current={props.ariaCurrent}
      aria-describedby={props.ariaDescribedBy}
      className={className}
      href={href}
      rel={rel}
      target={target}
    >
      {content}
    </a>
  );
}
