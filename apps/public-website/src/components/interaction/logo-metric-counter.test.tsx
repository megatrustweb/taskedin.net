import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { LogoMetricCounter } from "./logo-metric-counter.client";

describe("LogoMetricCounter localization", () => {
  it("keeps an Arabic grouped metric and suffix in one isolated LTR run", () => {
    const markup = renderToStaticMarkup(
      <LogoMetricCounter language="ar" prefix="+" suffix="" value={12_000} />
    );

    expect(markup).toContain('class="home-logo-metric__value cms-localized-number"');
    expect(markup).toContain('dir="ltr"');
    expect(markup).toContain('lang="ar"');
    expect(markup).toContain('<span class="sr-only">+١٢,٠٠٠</span>');
    expect(markup).not.toContain("aria-label=");
    expect(markup).toContain("+١٢,٠٠٠");
    expect(markup).not.toContain("٬");
  });

  it("moves a CMS suffix plus to the visual leading edge in Arabic", () => {
    const markup = renderToStaticMarkup(
      <LogoMetricCounter language="ar" prefix="" suffix="+" value={12_000} />
    );

    expect(markup).toContain("+١٢,٠٠٠");
    expect(markup).not.toContain("١٢,٠٠٠+");
    expect(markup).toContain('<span class="sr-only">+١٢,٠٠٠</span>');
  });
});
