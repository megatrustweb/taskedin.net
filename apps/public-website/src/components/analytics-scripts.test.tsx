import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/script", () => ({
  default: (props: ComponentProps<"script"> & { strategy?: string }) => {
    const { strategy, ...scriptProps } = props;
    void strategy;
    return <script {...scriptProps} />;
  }
}));

import { AnalyticsScripts } from "./analytics-scripts";

describe("AnalyticsScripts", () => {
  it("applies the document nonce to every enabled analytics script", () => {
    const markup = renderToStaticMarkup(
      <AnalyticsScripts
        nonce="0123456789abcdef0123456789abcdef"
        settings={{ ga4MeasurementId: "G-TEST123", gtmContainerId: "GTM-TEST123" }}
      />
    );

    expect(markup.match(/<script/gu)).toHaveLength(4);
    expect(markup.match(/nonce="0123456789abcdef0123456789abcdef"/gu)).toHaveLength(4);
    expect(markup).toContain("/gtm.js?id=GTM-TEST123");
    expect(markup).toContain("/gtag/js?id=G-TEST123");
    expect(markup).toContain("send_page_view:false");
  });

  it("honours explicit opt-out even with environment fallback and ignores malformed identifiers", () => {
    vi.stubEnv("NEXT_PUBLIC_GA4_MEASUREMENT_ID", "G-ENV1234");
    vi.stubEnv("NEXT_PUBLIC_GTM_CONTAINER_ID", "GTM-ENV1234");
    try {
      expect(renderToStaticMarkup(<AnalyticsScripts settings={{ analyticsMode: "off" }} />)).toBe(
        ""
      );
      expect(renderToStaticMarkup(<AnalyticsScripts settings={{ analyticsEvents: [] }} />)).toBe(
        ""
      );
      expect(
        renderToStaticMarkup(<AnalyticsScripts settings={{ visitorNotice: "maintenance" }} />)
      ).toBe("");
      expect(
        renderToStaticMarkup(
          <AnalyticsScripts
            settings={{ analyticsMode: "ga4", ga4MeasurementId: "G-123<script>" }}
          />
        )
      ).toBe("");
      const tagManager = renderToStaticMarkup(
        <AnalyticsScripts settings={{ analyticsMode: "gtm", gtmContainerId: "GTM-TEST123" }} />
      );
      expect(tagManager).toContain("gtm.js?id=GTM-TEST123");
      expect(tagManager).not.toContain("gtag/js");
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
