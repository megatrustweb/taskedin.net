import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HomePricingPrice } from "./home-pricing-price";

const labels = {
  beforePrice: "Previous price",
  currentPrice: "Current price",
  save: "Save",
  billedAnnually: "Billed annually at"
};
const price = {
  amount: 49,
  before: null,
  billedAmount: 490,
  period: "/ month",
  savingsPercent: null
};

describe("Home pricing presentation", () => {
  it("keeps one accessible animated counter in the active presentation", () => {
    const markup = renderToStaticMarkup(
      <HomePricingPrice
        active
        currency="USD"
        labels={labels}
        language="en"
        missingPriceLabel="Contact us"
        price={price}
        yearly={false}
      />
    );
    expect(markup).toContain('data-pricing-amount="49"');
    expect(markup).toContain('aria-live="polite"');
    expect(markup).not.toContain("home-pricing__billing-note");
    expect(markup).not.toContain("Billed annually at");
  });

  it("uses only inaccessible static typography to size the alternate period", () => {
    const markup = renderToStaticMarkup(
      <HomePricingPrice
        active={false}
        currency="USD"
        labels={labels}
        language="en"
        missingPriceLabel="Contact us"
        price={price}
        yearly
      />
    );
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).toContain('class="home-pricing__price-measure cms-localized-number"');
    expect(markup).toContain("Billed annually at");
    expect(markup).not.toContain('class="pricing-price-counter ');
    expect(markup).not.toContain("data-pricing-amount");
    expect(markup).not.toContain("aria-live");
  });
});
