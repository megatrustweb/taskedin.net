import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { formatPricingAmount, PricingPriceCounter } from "./pricing-price-counter";

describe("Arabic pricing number direction", () => {
  it("formats grouped prices with stable baseline punctuation", () => {
    expect(formatPricingAmount(1_119, "EGP", "ar")).toBe("E£\u00a0١,١١٩");
  });

  it("renders one semantic value and one lightweight rolling slot per localized digit", () => {
    const markup = renderToStaticMarkup(
      <PricingPriceCounter amount={1_119} currency="EGP" language="ar" />
    );

    expect(markup).toContain('class="pricing-price-counter cms-localized-number"');
    expect(markup).toContain('dir="ltr"');
    expect(markup).toContain('lang="ar"');
    expect(markup).toContain('class="pricing-price-counter__value sr-only"');
    expect(markup.match(/E£\u00a0١,١١٩/gu)).toHaveLength(1);
    expect(markup.match(/class="pricing-price-counter__digit"/gu)).toHaveLength(4);
    expect(markup).toContain('class="pricing-price-counter__visual"');
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('data-pricing-digit-track="٠\n١\n٢\n٣\n٤\n٥\n٦\n٧\n٨\n٩"');
    expect(markup).not.toContain("pricing-price-counter__track");
    expect(markup.match(/<span[^>]*pricing-price-counter__digit/gu)).toHaveLength(4);
    expect(markup).not.toContain("٬");
  });
});
