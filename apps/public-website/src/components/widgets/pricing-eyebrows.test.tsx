import { readFileSync } from "node:fs";
import postcss from "postcss";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { PublicPageRenderer } from "../public-page-renderer";
import { bootstrap, collections, page } from "./pricing-page-test-fixtures";

vi.mock("../interaction/pricing-billing-cards-island.client", async () => {
  const { PricingBillingCards } = await import("../interaction/pricing-billing-cards.client");
  return { PricingBillingCardsIsland: PricingBillingCards };
});

function render(language: "ar" | "en", withEyebrows: boolean) {
  const source = page();
  for (const [index, section] of source.widgets!.entries()) {
    if (index === 0) continue;
    for (const key of ["contentAr", "contentEn"] as const) {
      const label = key === "contentAr" ? "القسم" : "Section";
      section[key] = {
        ...(section[key] as object),
        ...(index === 1 && { title: "" }),
        eyebrow: withEyebrows ? `${label} ${index}` : " "
      };
    }
  }
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={bootstrap}
      collections={collections}
      language={language}
      page={source}
    />
  );
}

describe("Pricing section eyebrows", () => {
  it.each(["ar", "en"] as const)(
    "renders chosen step icons and action details in %s",
    (language) => {
      const source = page();
      for (const locale of ["contentEn", "contentAr"] as const) {
        const step = source.widgets![3]!;
        step[locale] = {
          ...(step[locale] as object),
          steps: [{ id: "one", title: "First", iconKey: "calendar" }]
        };
        const banner = source.widgets![5]!;
        banner[locale] = {
          ...(banner[locale] as object),
          supportNote: "Start today",
          benefits: [{ id: "one", iconKey: "calendar", label: "Plan now" }]
        };
      }
      const html = renderToStaticMarkup(
        <PublicPageRenderer
          bootstrap={bootstrap}
          collections={collections}
          language={language}
          page={source}
        />
      );
      expect(html).toMatch(/pricing-explainer__icon[^]*?lucide-calendar/);
      expect(html).toContain('class="action-banner__note">Start today');
      expect(html).toContain(">Plan now<");
    }
  );
  it.each(["ar", "en"] as const)(
    "keeps the %s plan label independent of the visible heading",
    (language) => {
      const html = render(language, true);
      const label = language === "ar" ? "القسم" : "Section";
      for (let index = 1; index <= 5; index++) {
        expect(html).toContain(`<p class="cms-section-heading__eyebrow">${label} ${index}</p>`);
      }
      expect(html).toContain(`<h2 class="sr-only">${language === "ar" ? "الباقات" : "Plans"}</h2>`);
      expect(html).not.toContain('aria-labelledby="pricing-widget-1-heading"');
      expect(html).not.toContain(language === "ar" ? "Section 1" : "القسم 1");
    }
  );

  it("omits blank labels and leaves the hero eyebrow intact", () => {
    const html = render("en", false);
    expect(html.match(/class="cms-section-heading__eyebrow"/g)).toHaveLength(1);
    expect(html).toContain('<p class="cms-section-heading__eyebrow">Pricing</p>');
  });

  it("keeps the original Action Bar and hero rules separate from Home marks", () => {
    const css = postcss.parse(
      readFileSync(new URL("../../styles/pricing-page.css", import.meta.url), "utf8")
    );
    const declarations = (selector: string) => {
      const values = new Map<string, string>();
      css.walkRules((rule) => {
        if (!rule.selectors.some((value) => value.replace(/\s+/gu, " ") === selector)) return;
        rule.walkDecls((decl) => {
          values.set(decl.prop, decl.value);
        });
      });
      return values;
    };
    const mark = declarations(
      ".pricing-page-widget:not(.pricing-page-hero, .pricing-page-cta) .cms-section-heading__eyebrow::before"
    );
    expect(mark.get("background")).toContain("/brand/taskedin-favicon.png");
    expect(mark.get("flex")).toBe("0 0 30px");
    const banner = declarations(".pricing-page-cta .cms-section-heading__eyebrow::before");
    expect(banner.get("inline-size")).toBe("22px");
    expect(banner.get("block-size")).toBe("3px");
    expect(banner.get("background")).toBe("var(--color-secondary)");
    expect(
      declarations(".pricing-page-cta .cms-section-heading__eyebrow").get("margin-block")
    ).toBe("0 6px");
    for (const edge of ["before", "after"]) {
      const line = declarations(`.pricing-page-hero .cms-section-heading__eyebrow::${edge}`);
      expect(line.get("block-size")).toBe("3px");
      expect(line.get("background")).toBe("var(--color-secondary)");
    }
  });
});
