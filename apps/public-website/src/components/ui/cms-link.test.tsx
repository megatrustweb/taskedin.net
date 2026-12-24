import Link from "next/link";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CmsLink } from "./cms-link";

describe("CmsLink navigation", () => {
  it("uses Next Link for a sanitized internal destination and still renders an anchor", () => {
    const element = CmsLink({
      children: "Pricing",
      href: "/pricing",
      kind: "internal",
      state: "enabled"
    });

    expect(element?.type).toBe(Link);
    expect(renderToStaticMarkup(element)).toContain(
      '<a class="cms-link cms-link--text" href="/pricing"'
    );
  });

  it("keeps current-page fragments native and uses the router for other pages", () => {
    const internal = (href: string) =>
      CmsLink({ children: "Read more", href, kind: "internal", state: "enabled" });
    expect(internal("#contact-request")?.type).toBe("a");
    expect(internal("/pricing#plans")?.type).toBe(Link);
    expect(internal("#")).toBeNull();
  });

  it("keeps an external destination as a native anchor with its browsing context", () => {
    const element = CmsLink({
      children: "Taskedin app",
      href: "https://app.taskedin.net/",
      kind: "external",
      newTab: true,
      state: "enabled"
    });

    expect(element?.type).toBe("a");
    expect(element?.props).toMatchObject({
      href: "https://app.taskedin.net/",
      rel: "noopener noreferrer",
      target: "_blank"
    });
  });
});
