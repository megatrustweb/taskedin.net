import Link from "next/link";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { TrackedLink } from "./tracked-link";

describe("TrackedLink", () => {
  it("renders analytics metadata without hydrating each link", () => {
    const markup = renderToStaticMarkup(
      <TrackedLink
        eventName="cta_click"
        eventParams={{ placement: "hero", empty: undefined, index: 1 }}
        href="/contact"
        navigation="internal"
      >
        Contact us
      </TrackedLink>
    );

    expect(markup).toContain('data-analytics-event="cta_click"');
    expect(markup).toContain(
      'data-analytics-params="{&quot;placement&quot;:&quot;hero&quot;,&quot;index&quot;:1}"'
    );
    expect(markup).not.toContain("onclick");
  });

  it("preserves a caller click handler for dialog dismissal before navigation", () => {
    const onClick = vi.fn();
    const element = TrackedLink({
      children: "Subscribe",
      eventName: "popup_cta_click",
      href: "/pricing",
      navigation: "internal",
      onClick
    });
    expect(element.type).toBe(Link);
    expect((element.props as { onClick?: unknown }).onClick).toBe(onClick);
  });

  it("preserves analytics and the native fragment action on the current page", () => {
    const onClick = vi.fn();
    const element = TrackedLink({
      children: "Send a request",
      href: "#contact-request",
      navigation: "internal",
      eventName: "public_cta_click",
      eventParams: { placement: "hero" },
      onClick
    });

    expect(element.type).toBe("a");
    expect(element.props).toMatchObject({
      href: "#contact-request",
      "data-analytics-event": "public_cta_click",
      "data-analytics-params": JSON.stringify({ placement: "hero" }),
      onClick
    });
  });

  it("uses native anchors for explicitly external navigation", () => {
    const element = TrackedLink({
      children: "Open app",
      eventName: "external_link_click",
      href: "https://app.taskedin.net/",
      navigation: "external"
    });

    expect(element.type).toBe("a");
  });
});
