import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";

import type { JsonObject, PublicCollections, PublicPage, SupportedLanguage } from "../../lib/types";
import { bootstrap, collections, contactWidget, widgets } from "./contact-widget.fixtures";
import { PublicPageRenderer } from "../public-page-renderer";
import PricingQuoteForm from "../interaction/pricing-quote-form";
import { preloadContactServiceRequestIsland } from "./contact-service-request-island.client";

beforeAll(async () => {
  await preloadContactServiceRequestIsland();
});

function renderContact(
  language: SupportedLanguage,
  sourceCollections: PublicCollections = collections,
  sourceBootstrap = bootstrap,
  sourceWidgets = widgets
) {
  const page: PublicPage = {
    id: "contact-page",
    slugAr: "contact-us",
    slugEn: "contact-us",
    titleAr: "تواصل معنا",
    titleEn: "Contact",
    widgets: sourceWidgets
  };
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={sourceBootstrap}
      collections={sourceCollections}
      language={language}
      page={page}
    />
  );
}

describe("Contact widget renderers", () => {
  it.each(["ar", "en"] as const)(
    "warns visitors when verification becomes unavailable on service requests and quotes (%s)",
    (language) => {
      const captcha = { provider: "unavailable" } as const;
      const contact = renderContact(language, collections, { ...bootstrap, captcha });
      const quote = renderToStaticMarkup(
        <PricingQuoteForm
          language={language}
          quote={{
            planId: "sample",
            title: "Quote",
            description: "Details",
            button: "Quote",
            href: null,
            preview: false,
            captcha
          }}
          modules={[]}
        />
      );
      for (const markup of [contact, quote]) {
        expect(markup).toContain(
          language === "ar" ? "التحقق غير متاح" : "Verification is temporarily unavailable"
        );
        expect(markup).toMatch(
          /<button[^>]*(?:type="submit"[^>]*disabled|disabled[^>]*type="submit")/
        );
        expect(markup).not.toContain("challenges.cloudflare.com");
      }
    }
  );
  it("passes the public CAPTCHA bootstrap contract to the service-request island", () => {
    const markup = renderContact("en", collections, {
      ...bootstrap,
      captcha: {
        action: "service_request",
        provider: "turnstile",
        siteKey: "public-site-key"
      }
    });

    expect(markup).toContain('data-turnstile-captcha="pending"');
    expect(markup).not.toContain("challenges.cloudflare.com");
  });

  it.each(["ar", "en"] as const)(
    "shares floating symbols, respects empty lists and limits rendering to five (%s)",
    (language) => {
      const hero = widgets[0]!;
      const renderHero = (accents?: JsonObject[], withImage = true) => {
        const content = { title: "Hero", ...(accents ? { accents } : {}) };
        return renderContact(language, collections, bootstrap, [
          {
            ...hero,
            contentEn: content,
            contentAr: content,
            config: {
              ...(hero.config as JsonObject),
              mediaId: withImage ? "contact-hero-media" : ""
            }
          }
        ]);
      };
      expect(renderHero()).toContain('class="hero-accents" aria-hidden="true" data-count="2"');
      expect(renderHero([])).not.toContain("hero-accents");
      expect(renderHero(undefined, false)).not.toContain("hero-accents");
      const markup = renderHero([
        { id: "a", iconKey: "headset", showBackground: false, iconColor: "#8040cc" },
        { id: "b", iconMediaId: "contact-hero-media", backgroundColor: "#f5f3fa" },
        ...["c", "d", "e", "f"].map((id) => ({ id, iconKey: "help" }))
      ]);
      expect(markup.match(/class="hero-accents__icon"/g)).toHaveLength(5);
      expect(markup).toContain('data-transparent="true"');
      expect(markup).toContain("color:#8040cc");
      expect(markup).toContain("background-color:#f5f3fa");
      expect(markup.match(/<img\b/g)).toHaveLength(2);
    }
  );
  it("routes the Contact Hero action through the managed section resolver", () => {
    const managed = contactWidget(
      "inner_hero",
      "contactHero",
      0,
      { primaryCtaLabel: "Open contact", title: "Contact" },
      { primaryCtaLabel: "تواصل", title: "تواصل" },
      { primaryCtaPageId: "contact-page" }
    );
    const markup = renderContact(
      "en",
      collections,
      {
        ...bootstrap,
        routeCatalogue: [
          { id: "contact-page", parentId: null, slugAr: "contact", slugEn: "contact" }
        ]
      },
      [managed]
    );

    expect(markup).toContain('href="/contact"');
  });
  it("resolves managed destinations on contact help-path cards", () => {
    const managed = contactWidget(
      "cards_grid",
      "contactHelpPaths",
      0,
      {
        cards: [
          {
            actionExternalLinkKey: "app_support",
            actionLabel: "Open support",
            iconKey: "help",
            id: "support",
            title: "Support"
          }
        ],
        title: "Help"
      },
      { cards: [], title: "المساعدة" }
    );
    const markup = renderContact("en", collections, bootstrap, [managed]);

    expect(markup).toContain('href="https://example.test/support"');
    expect(markup).toContain('target="_blank"');
  });
  it("renders the four-section Figma composition with one H1 and exact CMS media", () => {
    const markup = renderContact("en");
    expect(markup.match(/class="section-shell contact-section/g)).toHaveLength(4);
    expect(markup.match(/<h1/g)).toHaveLength(1);
    for (const preset of [
      "contactHero",
      "contactDetails",
      "contactServiceRequest",
      "contactHelpPaths"
    ]) {
      expect(markup).toContain(`data-widget-preset="${preset}"`);
    }
    expect(markup).toContain("contact-hero.png");
    expect(markup.match(/class="contact-help-card"/g)).toHaveLength(4);
  });

  it("renders strict required controls from active request types and the canonical country list", () => {
    const markup = renderContact("en");
    expect(markup).toContain('name="country" required=""');
    expect(markup).toContain('required="" type="radio" name="requestTypeId"');
    expect(markup).toContain('minLength="20"');
    expect(markup).toContain("Sales");
    expect(markup.match(/<option/g)).toHaveLength(250);
    expect(markup).toContain("Attachments are not available yet.");
    expect(markup).not.toContain('type="file"');
  });

  it.each(["ar", "en"] as const)(
    "shortens only untouched tips, preserves staff edits and omits empty guidance (%s)",
    (language) => {
      const original =
        language === "ar"
          ? {
              id: "bilingual",
              title: "حجم الفريق",
              description: "لطلب عرض سعر، حدّد عدد الأشخاص الذين سيستخدمون تاسكدين."
            }
          : {
              id: "bilingual",
              title: "Team size",
              description: "For a quote, tell us how many people will use Taskedin."
            };
      const compact =
        language === "ar"
          ? "لعرض السعر، حدّد عدد المستخدمين."
          : "For a quote, include the number of users.";
      const renderGuide = (cards: JsonObject[], privacyNotice = "") => {
        const content = { title: "Contact", trustTitle: "Guide", cards, privacyNotice };
        return renderContact(language, collections, bootstrap, [
          contactWidget("service_request_form", "contactServiceRequest", 0, content, content)
        ]);
      };
      const markup = renderGuide([original]);
      expect(markup).toContain(compact);
      expect(markup).not.toContain(original.description);
      const edited = renderGuide([{ ...original, description: "**Custom**" }], "Private note");
      expect(edited).toContain("<strong>Custom</strong>");
      expect(edited).toContain("Private note");
      expect(edited).not.toContain(compact);
      expect(renderGuide([{ ...original, title: "Custom" }])).toContain(original.description);
      expect(renderGuide([])).not.toContain("contact-service__trust");
      expect(renderGuide([])).toContain('class="contact-form"');
    }
  );

  it("localizes content and internal destinations without mirroring product or social media", () => {
    const markup = renderContact("ar");
    expect(markup).toContain("لنبدأ محادثة");
    expect(markup).toContain('href="/ar/features"');
    expect(markup).toContain('data-social-brand="linkedin"');
    expect(markup).not.toContain("Let’s Start a Conversation");
  });

  it("keeps localized footer order and icons, skips hidden channels and merges block links once", () => {
    const content = {
      version: 1,
      socialLinks: [
        { id: "ig", externalLinkKey: "instagram", label: { en: "Team photos", ar: "صور الفريق" } },
        { id: "li", externalLinkKey: "linkedin", label: { en: "Work updates", ar: "أخبار العمل" } }
      ]
    };
    const source = {
      ...bootstrap,
      footer: [{ id: "social", contentAr: content, contentEn: content }],
      externalLinks: [
        ...bootstrap.externalLinks,
        {
          id: "ig",
          key: "instagram",
          labelEn: "Instagram",
          labelAr: "إنستغرام",
          url: "https://example.test/ig",
          visibleInAr: false,
          visibleInEn: true,
          openInNewTab: true
        }
      ]
    };
    const en = renderContact("en", collections, source);
    const ar = renderContact("ar", collections, source);
    expect(en).toContain('data-social-brand="instagram"');
    expect(en).toContain("Team photos");
    expect(en.indexOf("Team photos")).toBeLessThan(en.indexOf("Work updates"));
    expect(en.match(/href="https:\/\/example.test\/linkedin"/g)).toHaveLength(1);
    expect(ar).not.toContain("https://example.test/ig");
    expect(ar).toContain("أخبار العمل");
  });

  it("displays masked phone numbers without creating partial dial or messaging links", () => {
    const renderPhone = (phone: string) =>
      renderContact("ar", collections, bootstrap, [
        contactWidget(
          "contact_info",
          "contactDetails",
          1,
          {},
          { phoneLabel: "الهاتف" },
          { phone, whatsapp: phone }
        )
      ]);
    const masked = renderPhone("+20 2 1234 XXXX");
    expect(masked).toContain('dir="ltr">+20 2 1234 XXXX');
    expect(masked).not.toMatch(/href="(?:tel:|https:\/\/wa\.me)/);
    expect(renderPhone("invalid 1234567")).not.toContain("tel:");
    const valid = renderPhone("+1 (202) 555-0100");
    expect(valid).toContain('href="tel:+12025550100"');
    expect(valid).toContain('href="https://wa.me/12025550100"');
  });

  it("omits unconfigured channels and handles unavailable request types", () => {
    const missingDetails = renderContact("en");
    const noRequestTypes = renderContact("en", { ...collections, requestTypes: [] });
    expect(missingDetails).not.toContain("Details will appear once published.");
    expect(missingDetails).not.toContain('class="contact-detail-card"');
    expect(missingDetails).toContain('class="contact-support-callout"');
    expect(missingDetails).not.toContain("10 Example Street");
    expect(noRequestTypes).toContain("Request types are not available");
    expect(noRequestTypes).toContain('disabled=""');
  });

  it("defines every Material 3 window boundary and reduced-motion fallback", () => {
    const css = readFileSync(new URL("../../styles/contact.css", import.meta.url), "utf8");
    expect(css).toContain("@media (max-width: 599px)");
    expect(css).toContain("@media (max-width: 839px)");
    expect(css).toContain("@media (max-width: 1199px)");
    expect(css).toContain("@media (min-width: 1200px)");
    expect(css).toContain("@media (min-width: 1600px)");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("themes contact cards and every service-request state with semantic roles", () => {
    const css = readFileSync(new URL("../../styles/contact.css", import.meta.url), "utf8");
    expect(css).toContain("--contact-border: var(--color-line)");
    expect(css).toContain('html[data-public-color-scheme="dark"] .contact-section');
    expect(css).toContain('html[data-public-color-scheme="system"] .contact-section');
    expect(css).toContain("background: var(--color-surface-elevated)");
    const accents = readFileSync(new URL("../../styles/hero-accents.css", import.meta.url), "utf8");
    expect(css).toContain('@import "./hero-accents.css"');
    expect(accents).toContain("var(--shadow-card)");
    expect(accents).toContain("@media (prefers-reduced-motion: no-preference)");
    expect(css).toContain("outline: 3px solid var(--color-focus-ring)");
  });
});
