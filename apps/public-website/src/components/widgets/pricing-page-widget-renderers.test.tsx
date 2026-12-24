import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import type { PublicBootstrap, PublicCollections, SupportedLanguage } from "../../lib/types";
import { bootstrap, collections, page, plan, plans } from "./pricing-page-test-fixtures";
import { PublicPageRenderer } from "../public-page-renderer";

// Synchronous markup tests use the real cards. Built-page tests cover Next's chunk loading.
vi.mock("../interaction/pricing-billing-cards-island.client", async () => {
  const { PricingBillingCards } = await import("../interaction/pricing-billing-cards.client");
  return { PricingBillingCardsIsland: PricingBillingCards };
});

function render(
  language: SupportedLanguage,
  sourceBootstrap: PublicBootstrap = bootstrap,
  sourceCollections: PublicCollections = collections
) {
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={sourceBootstrap}
      collections={sourceCollections}
      language={language}
      page={page()}
    />
  );
}

describe("Pricing page renderers", () => {
  it.each([
    ["ar", 4],
    ["en", 4],
    ["ar", 5],
    ["en", 5]
  ] as const)("includes all %s cards and comparison actions for %i plans", (language, count) => {
    const markup = render(language, bootstrap, {
      ...collections,
      pricing: {
        ...collections.pricing,
        plans: [
          ...plans,
          { ...plan("custom", 3), pricingType: "REQUEST_QUOTE" },
          ...(count === 5 ? [plan("partner", 4)] : [])
        ]
      }
    });
    expect(markup.match(/<article class="pricing-plan-card/g)).toHaveLength(count);
    expect(markup.match(/scope="col"/g)).toHaveLength(count + 1);
    expect(markup).toMatch(new RegExp(`colspan="${count + 1}" scope="colgroup"`, "i"));
    const footer = markup.split("<tfoot>")[1]!.split("</tfoot>")[0]!;
    expect(footer.match(/<td/g)).toHaveLength(count);
    expect(footer.match(/aria-haspopup="dialog"/g)).toHaveLength(1);
  });

  it.each(["ar", "en"] as const)(
    "uses the saved billing settings and formatted steps in %s",
    (language) => {
      const source = page();
      const card = source.widgets![1]!;
      card.config = {
        ...(card.config as object),
        defaultBillingPeriod: "yearly",
        showBillingToggle: false
      };
      const explainer = source.widgets![3]!;
      const key = language === "ar" ? "contentAr" : "contentEn";
      const label = language === "ar" ? "المعادل الشهري" : "Monthly equivalent";
      card[key] = { ...(card[key] as object), annualEquivalentLabel: label };
      explainer[key] = { steps: [{ id: "first", title: "Step", description: "**CMS**" }] };
      const markup = renderToStaticMarkup(
        <PublicPageRenderer
          bootstrap={bootstrap}
          collections={collections}
          language={language}
          page={source}
        />
      );
      expect(markup).not.toContain('class="pricing-billing-toggle"');
      expect(markup).toContain('data-billing-period="yearly"');
      expect(markup).toContain(label);
      expect(markup).toContain(language === "ar" ? "/ سنة" : "/ year");
      expect(markup).toMatch(/<strong>[^]*?CMS[^]*?<\/strong>/);
      expect(markup).not.toContain("**CMS**");
    }
  );

  const sheet = readFileSync(new URL("../../styles/pricing-page.css", import.meta.url), "utf8");
  const css = sheet.replace(/@import "\.\/([a-z-]+\.css)";/g, (_, file: string) =>
    readFileSync(new URL(`../../styles/${file}`, import.meta.url), "utf8")
  );

  it("renders the complete six-section English composition with semantic data states", () => {
    const markup = render("en");
    expect(markup.match(/data-widget-preset="pricing/g)).toHaveLength(6);
    expect(markup.match(/<article class="pricing-plan-card/g)).toHaveLength(3);
    expect(markup).toMatch(/pricing-plan-card__features[^]*?checklist-mark/);
    expect(markup).toContain('data-pricing-amount="0"');
    expect(markup).toContain('<span class="pricing-price-counter__value sr-only">$0</span>');
    expect(markup).toContain('class="pricing-price-counter__digit"');
    expect(markup).not.toContain("pricing-price-counter__track");
    expect(markup).not.toContain(".00");
    expect(markup).toContain("Contact us");
    expect(markup).toContain('data-media-id="tasks-icon"');
    expect(markup).toMatch(/<h4 id="[^"]+">Modules<\/h4>/);
    expect(markup).toContain('role="tooltip"');
    expect(markup).toContain('<span class="sr-only">Plan module</span>');
    expect(markup).toContain('aria-pressed="true"');
    expect(markup).toContain('data-pricing-enhanced="false"');
    expect(markup).toContain('class="pricing-billing-toggle" data-period="monthly"');
    expect(markup).toContain('<table class="pricing-comparison__table">');
    expect(markup).toContain('<th data-popular="true" scope="col">Plan 2</th>');
    expect(markup).toContain('<td data-popular="true">');
    expect(markup).toContain('scope="colgroup"');
    expect(markup).toContain(
      'aria-label="Included" class="pricing-comparison__included" role="img"'
    );
    expect(markup).toMatch(/pricing-comparison__included" role="img"><svg[^>]*checklist-mark/);
    expect(markup).toContain("20 users");
    expect(markup).toContain("Pricing question");
    expect(markup).not.toContain("Other question");
    expect(markup).toContain('href="https://example.test/trial"');
  });

  it("renders independently managed Arabic content and RTL billing controls", () => {
    const markup = render("ar");
    expect(markup).toContain("اختر باقتك");
    expect(markup).toMatch(/<h4 id="[^"]+">الوحدات<\/h4>/);
    expect(markup).toContain("سؤال الأسعار");
    expect(markup).toContain('class="pricing-plans-ui" data-pricing-enhanced="false" dir="rtl"');
    expect(markup).toContain(
      '<bdi class="cms-localized-number" dir="ltr" lang="ar">٢٠</bdi> مستخدم'
    );
  });

  it.each(["ar", "en"] as const)(
    "keeps the %s card hierarchy without a visible title",
    (language) => {
      const source = page();
      const widget = source.widgets![1]!;
      for (const key of ["contentAr", "contentEn"] as const) {
        widget[key] = { ...(widget[key] as object), title: "", modulesLabel: "" };
      }
      const markup = renderToStaticMarkup(
        <PublicPageRenderer
          bootstrap={bootstrap}
          collections={collections}
          language={language}
          page={source}
        />
      );
      expect(markup).toContain(
        `<h2 class="sr-only">${language === "ar" ? "الباقات" : "Plans"}</h2>`
      );
      expect(markup).toContain(language === "ar" ? "الوحدات المشمولة" : "Included modules");
      expect(markup.match(/data-active="false"/g)).toHaveLength(3);
      expect(markup.match(/data-pricing-amount=/g)).toHaveLength(2);
    }
  );

  it.each(["ar", "en"] as const)("keeps quote-only plans free of price data in %s", (language) => {
    const markup = render(language, bootstrap, {
      ...collections,
      pricing: {
        ...collections.pricing,
        plans: plans.map((plan) => ({
          ...plan,
          pricingType: "REQUEST_QUOTE",
          quoteTitleEn: "Tailored to you",
          quoteDescriptionEn: "Based on **team size**",
          quoteButtonAr: "احصل على عرض"
        }))
      }
    });
    expect(markup).not.toMatch(
      /pricing-billing-toggle|pricing-price-counter|data-billing-period|<del|data-pricing-amount|example.test\/subscribe/
    );
    expect(markup.match(/aria-haspopup="dialog"/g)).toHaveLength(6);
    expect(markup.split("<tfoot>")[1]?.match(/aria-haspopup="dialog"/g)).toHaveLength(3);
    expect(markup).not.toContain("data-plan-trial");
    expect(markup.match(/command="show-modal"/g)).toHaveLength(6);
    expect(markup).not.toMatch(/<a[^>]+aria-haspopup="dialog"/);
    expect(markup.match(/<noscript><a/g)).toHaveLength(6);
    expect(markup).toContain(language === "ar" ? "تسعير مخصص" : "Tailored to you");
    expect(markup).toContain(language === "ar" ? "احصل على عرض" : "Request a quote");
    expect(markup).toContain(language === "ar" ? "/فريق/تواصل" : "/en/team/get-in-touch");
    if (language === "en") expect(markup).toContain("<strong>team size</strong>");
    expect(markup).toContain('data-media-id="tasks-icon"');
  });

  it.each(["ar", "en"] as const)(
    "retains billing and trial actions on mixed %s plans",
    (language) => {
      const markup = render(language, bootstrap, {
        ...collections,
        pricing: {
          ...collections.pricing,
          plans: [
            { ...plan("starter", 0), pricingType: "FIXED", showTrialButton: true },
            { ...plan("growth", 1), pricingType: "STARTING_FROM", showTrialButton: false },
            {
              ...plan("enterprise", 2),
              pricingType: "REQUEST_QUOTE",
              showTrialButton: true,
              ctaLabelAr: null,
              ctaLabelEn: null,
              ctaExternalLinkKey: "free_trial"
            }
          ]
        }
      });
      expect(markup).toContain("pricing-billing-toggle");
      expect(markup).toContain(language === "ar" ? "يبدأ من" : "Starting from");
      expect(markup.match(/data-pricing-amount=/g)).toHaveLength(2);
      expect(markup.match(/aria-haspopup="dialog"/g)).toHaveLength(2);
      expect(markup.match(/data-plan-trial=/g)).toHaveLength(2);
      expect(markup.match(/href="https:\/\/example.test\/subscribe"/g)).toHaveLength(4);
      expect(markup.match(/href="https:\/\/example.test\/trial"/g)).toHaveLength(3);
      expect(markup).toContain(
        language === "ar" ? "جرّب مجانًا لمدة 14 يومًا" : "Try free for 14 days"
      );
    }
  );

  it("preserves the quote label and skips the trial when its URL is already the primary action", () => {
    const markup = render(
      "en",
      {
        ...bootstrap,
        externalLinks: [
          ...bootstrap.externalLinks,
          { ...bootstrap.externalLinks[1]!, key: "alias", id: "alias" }
        ]
      },
      {
        ...collections,
        pricing: {
          ...collections.pricing,
          plans: [
            { ...plan("starter", 0), ctaExternalLinkKey: "alias", showTrialButton: true },
            {
              ...plan("growth", 1),
              pricingType: "REQUEST_QUOTE",
              ctaLabelEn: "Explore free",
              ctaExternalLinkKey: "free_trial",
              showTrialButton: true
            }
          ]
        }
      }
    );
    expect(markup.match(/data-plan-trial=/g)).toHaveLength(1);
    expect(markup).toContain("Explore free");
    expect(markup).not.toContain("Try free for 14 days");
  });

  it.each([{ isActive: false }, { visibleInEn: false }, { url: "javascript:alert(1)" }])(
    "omits unavailable trials without losing the subscription action (%o)",
    (settings) => {
      const markup = render(
        "en",
        {
          ...bootstrap,
          externalLinks: bootstrap.externalLinks.map((link) =>
            link.key === "free_trial" ? { ...link, ...settings } : link
          )
        },
        {
          ...collections,
          pricing: {
            ...collections.pricing,
            plans: [{ ...plan("starter", 0), showTrialButton: true }]
          }
        }
      );
      expect(markup).not.toContain("data-plan-trial");
      expect(markup).toContain('href="https://example.test/subscribe"');
    }
  );

  it.each([
    ["inactive", { isActive: false, url: "https://example.test/subscribe" }],
    ["locale-hidden", { visibleInEn: false, url: "https://example.test/subscribe" }],
    ["unsafe", { url: "javascript:alert(1)" }]
  ])("does not render %s plan destinations", (_label, externalLink) => {
    const markup = render("en", {
      ...bootstrap,
      externalLinks: [
        {
          id: "subscription",
          key: "subscription",
          labelAr: "الاشتراك",
          labelEn: "Subscription",
          ...externalLink
        }
      ]
    });
    expect(markup).not.toContain('href="https://example.test/subscribe"');
    expect(markup).not.toContain("javascript:alert(1)");
  });

  it("defines all Material window transitions, sticky comparison behavior, and reduced motion", () => {
    const primitives = readFileSync(
      new URL("../../styles/primitives.css", import.meta.url),
      "utf8"
    );
    expect(css).toContain("@media (min-width: 840px)");
    expect(css).toContain("@media (min-width: 1200px)");
    expect(css).toContain("@media (max-width: 839px)");
    expect(css).toContain("@media (max-width: 599px)");
    expect(css).toContain("inset-inline-start: 0");
    expect(css).toContain('.pricing-billing-toggle[data-period="yearly"]::before');
    expect(css).toContain("transition: inset-inline-start 320ms cubic-bezier(0.22, 1, 0.36, 1)");
    expect(primitives).toContain(".pricing-price-counter__digit::before");
    expect(primitives).toContain("transition: transform 440ms cubic-bezier(0.22, 1, 0.36, 1)");
    expect(css).toContain(".pricing-plan-card__popular");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("uses adaptive plan, toggle, table, FAQ, focus, and on-brand roles", () => {
    expect(css).toContain("--pricing-border: var(--color-line)");
    expect(css).toContain("--pricing-eyebrow-text: var(--color-primary)");
    expect(css).toContain("--pricing-eyebrow-text: var(--color-text-primary)");
    expect(css).toContain("background: var(--color-surface-elevated)");
    expect(css).toContain("box-shadow: var(--shadow-card)");
    expect(css).toContain("color: var(--color-on-brand)");
    expect(css).toContain("outline: 3px solid var(--color-focus-ring)");
    expect(css).toMatch(/\.pricing-comparison__scroller\s*\{[\s\S]*?overflow-x: auto/);
    expect(css).toContain('html[data-public-color-scheme="dark"] .pricing-page-section');
    expect(css).toContain('html[data-public-color-scheme="system"] .pricing-page-section');
    expect(css).toMatch(
      /\.pricing-page-hero \.cms-section-heading__eyebrow,[\s\S]*?color: var\(--pricing-eyebrow-text\)/
    );
  });
});
