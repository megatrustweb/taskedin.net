import { readFileSync } from "node:fs";
import { defaultPublicHeaderConfig, defaultPublicTheme } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";

import type {
  JsonObject,
  PublicBootstrap,
  PublicCollections,
  PublicPage,
  PublicPageWidget,
  SupportedLanguage
} from "../../lib/types";
import { PublicPageRenderer } from "../public-page-renderer";
import { preloadPolicyTableOfContentsIsland } from "../interaction/policy-toc-island.client";

beforeAll(async () => {
  await preloadPolicyTableOfContentsIsland();
});

const bootstrap: PublicBootstrap = {
  defaultLanguage: "ar",
  externalLinks: [],
  footer: [],
  header: defaultPublicHeaderConfig,
  media: [],
  navigation: [],
  routeCatalogue: [],
  theme: defaultPublicTheme,
  validationIssues: []
};

const collections: PublicCollections = {
  blogPosts: [],
  faqs: [],
  featureCategories: [],
  features: [],
  media: [],
  onboarding: { categories: [], items: [], media: [] },
  pricing: { comparisonRows: [], media: [], modules: [], plans: [] },
  requestTypes: []
};

function policyWidget(
  key: "inner_hero" | "policy_rich_text" | "cards_grid" | "cta_banner",
  preset: string,
  ordering: number,
  contentEn: JsonObject,
  contentAr: JsonObject,
  policy?: JsonObject
): PublicPageWidget {
  return {
    config: {
      ...(policy ? { policy } : {}),
      presentation: { preset, widgetKey: key }
    },
    contentAr,
    contentEn,
    id: `policy-${ordering}`,
    ordering,
    widgetDefinition: { id: `definition-${key}`, key, nameAr: "قسم", nameEn: "Section" }
  };
}

const heroEn = {
  description: "Approved copy is managed independently.",
  effectiveDateLabel: "Effective Date",
  eyebrow: "Legal",
  homeLabel: "Home",
  languageLabel: "Language",
  languageValue: "English",
  lastUpdatedLabel: "Last Updated",
  missingDateLabel: "Under review",
  title: "Privacy Policy"
};
const heroAr = {
  description: "تتم إدارة النص العربي بصورة مستقلة.",
  effectiveDateLabel: "تاريخ السريان",
  eyebrow: "قانوني",
  homeLabel: "الرئيسية",
  languageLabel: "اللغة",
  languageValue: "العربية",
  lastUpdatedLabel: "آخر تحديث",
  missingDateLabel: "غير محدد",
  title: "سياسة الخصوصية"
};
const cardEn = {
  actionLabel: "View terms",
  actionLink: "/terms-and-conditions",
  description: "Related policy",
  iconKey: "terms",
  id: "terms",
  title: "Terms"
};
const cardAr = {
  ...cardEn,
  actionLabel: "عرض الشروط",
  description: "سياسة مرتبطة",
  title: "الشروط"
};

function buildWidgets(arHtml = "<h2>المقدمة</h2><p>نص عربي مستقل.</p>") {
  return [
    policyWidget("inner_hero", "policyHero", 0, heroEn, heroAr, {
      effectiveDate: null,
      lastUpdatedDate: "2026-08-06",
      showBreadcrumb: true,
      version: 1
    }),
    policyWidget(
      "policy_rich_text",
      "policyDocument",
      1,
      {
        emptyState: "English legal copy is unavailable.",
        html: '<h2 id="authored">Introduction</h2><h3>Scope</h3><p>English-only legal marker.</p><table><caption>Timing</caption><tbody><tr><td>Example</td></tr></tbody></table>',
        pendingNotice: "Pending legal approval.",
        tableOfContentsLabel: "On this page"
      },
      {
        emptyState: "النص القانوني العربي غير متاح.",
        html: arHtml,
        pendingNotice: "بانتظار الاعتماد القانوني.",
        tableOfContentsLabel: "في هذه الصفحة"
      },
      { copyStatus: "pending", showTableOfContents: true, version: 1 }
    ),
    policyWidget(
      "cards_grid",
      "policyRelated",
      2,
      { cards: [cardEn], description: "Continue reading.", title: "Related Policies" },
      { cards: [cardAr], description: "تابع القراءة.", title: "سياسات ذات صلة" }
    ),
    policyWidget(
      "cta_banner",
      "policyCta",
      3,
      {
        actionLabel: "Contact Us",
        actionLink: "/contact-us",
        description: "Send a general question.",
        title: "Questions?"
      },
      {
        actionLabel: "تواصل معنا",
        actionLink: "/contact-us",
        description: "أرسل استفسارًا عامًا.",
        title: "هل لديك سؤال؟"
      }
    )
  ];
}

function renderPolicy(
  language: SupportedLanguage,
  widgets = buildWidgets(),
  sourceBootstrap = bootstrap
) {
  const page: PublicPage = {
    id: "privacy-page",
    slugAr: "privacy-policy",
    slugEn: "privacy-policy",
    titleAr: "سياسة الخصوصية",
    titleEn: "Privacy Policy",
    widgets
  };
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={sourceBootstrap}
      collections={collections}
      language={language}
      page={page}
    />
  );
}

describe("Policy widget renderers", () => {
  it("resolves managed Page and External Link destinations for policy actions", () => {
    const managed = buildWidgets();
    managed[2]!.contentEn = {
      cards: [
        {
          actionLabel: cardEn.actionLabel,
          actionPageId: "terms-page",
          description: cardEn.description,
          iconKey: cardEn.iconKey,
          id: cardEn.id,
          title: cardEn.title
        }
      ],
      title: "Related Policies"
    };
    managed[3]!.contentEn = {
      actionExternalLinkKey: "support_form",
      actionLabel: "Contact Us",
      title: "Questions?"
    };
    const markup = renderPolicy("en", managed, {
      ...bootstrap,
      externalLinks: [
        {
          id: "support",
          key: "support_form",
          labelAr: "الدعم",
          labelEn: "Support",
          openInNewTab: true,
          url: "https://example.test/support",
          visibleInAr: true,
          visibleInEn: true
        }
      ],
      routeCatalogue: [{ id: "terms-page", parentId: null, slugAr: "terms", slugEn: "terms" }]
    });

    expect(markup).toContain('href="/en/terms"');
    expect(markup).toContain('href="https://example.test/support"');
    expect(markup).toContain('target="_blank"');
  });
  it("renders the exact four-section policy composition with one H1 and deterministic TOC", () => {
    const markup = renderPolicy("en");
    expect(markup.match(/class="section-shell policy-section/g)).toHaveLength(4);
    expect(markup.match(/<h1/g)).toHaveLength(1);
    for (const preset of ["policyHero", "policyDocument", "policyRelated", "policyCta"]) {
      expect(markup).toContain(`data-widget-preset="${preset}"`);
    }
    expect(markup).toContain('id="policy-1-section-1"');
    expect(markup).toContain('href="#policy-1-section-2"');
    expect(markup).not.toContain('id="authored"');
    expect(markup).toContain("<table>");
  });

  it("never falls back to the other locale for the legal body", () => {
    const markup = renderPolicy("ar", buildWidgets(""));
    expect(markup).toContain("النص القانوني العربي غير متاح.");
    expect(markup).not.toContain("English-only legal marker.");
    expect(markup).not.toContain("Introduction");
  });

  it("renders managed pending and missing-date states plus localized internal routes", () => {
    const english = renderPolicy("en");
    const arabic = renderPolicy("ar");
    expect(english).toContain("Pending legal approval.");
    expect(english).toContain("Under review");
    expect(english).toContain("Aug 6, 2026");
    expect(english).toContain('href="/en/contact-us"');
    expect(arabic).toContain('href="/contact-us"');
    expect(arabic).toContain("بانتظار الاعتماد القانوني.");
  });

  it("omits unsafe related links and renders missing CTA destinations disabled without placeholder hrefs", () => {
    const widgets = buildWidgets();
    widgets[2]!.contentEn = {
      cards: [{ ...cardEn, actionLink: "javascript:alert(1)" }],
      title: "Related Policies"
    };
    widgets[3]!.contentEn = { actionLabel: "Contact Us", actionLink: null, title: "Questions?" };
    const markup = renderPolicy("en", widgets);
    expect(markup).not.toContain("javascript:");
    expect(markup).not.toContain('href="#"');
    expect(markup).toContain('aria-disabled="true"');
  });

  it("separates default artwork, custom fills and an explicitly empty decoration list", () => {
    for (const [i, layer] of [
      [0, "gridDots"],
      [2, "gradientGlow"],
      [3, "mesh"]
    ] as const) {
      const block = buildWidgets()[i]!;
      const markup = (sectionBackground: JsonObject) =>
        renderPolicy("en", [
          { ...block, config: { ...(block.config as JsonObject), sectionBackground } }
        ]);
      const fill = { type: "solid", color: "#f2ecfa" };
      expect(markup({ fill })).toContain(`data-layer="${layer}"`);
      expect(markup({ fill, decorations: [] })).toContain("#f2ecfa");
      expect(markup({ decorations: [] })).not.toContain('class="section-art"');
    }
  });

  it("keeps approved articles sanitized and readable when the index is hidden", () => {
    const document = buildWidgets(
      "<h2>عنوان</h2><p onclick='x()'>نص</p><script>unsafe()</script>"
    )[1]!;
    const markup = renderPolicy("ar", [
      {
        ...document,
        config: {
          ...(document.config as JsonObject),
          policy: { version: 1, copyStatus: "approved", showTableOfContents: false }
        }
      }
    ]);
    expect(markup).toContain("عنوان");
    expect(markup).toContain("<p>نص</p>");
    expect(markup).not.toMatch(/policy-pending-notice|policy-document__toc|onclick|unsafe\(\)/);
  });

  const css = ["policy", "policy-reading", "policy-resources"]
    .map((name) => readFileSync(new URL(`../../styles/${name}.css`, import.meta.url), "utf8"))
    .join("\n");
  it("defines all Material 3 boundaries, internal table scrolling, and reduced-motion stability", () => {
    expect(css).toContain("@media (max-width: 599px)");
    expect(css).toContain("@media (min-width: 600px) and (max-width: 839px)");
    expect(css).toContain("@media (min-width: 840px) and (max-width: 1199px)");
    expect(css).toContain("@media (min-width: 1200px) and (max-width: 1599px)");
    expect(css).toContain("@media (min-width: 1600px)");
    expect(css).toContain("overflow-x: auto");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
  });

  it("uses adaptive surfaces for the sticky TOC, rich content, tables, and related cards", () => {
    expect(css).toContain("--policy-border: var(--color-line)");
    expect(css).toContain('html[data-public-color-scheme="dark"] .policy-section');
    expect(css).toContain('html[data-public-color-scheme="system"] .policy-section');
    expect(css).toContain("background: var(--color-surface-elevated)");
    expect(css).toContain("outline: 3px solid var(--color-focus-ring)");
    expect(css).toContain("position: sticky");
    expect(css).toContain("overflow-x: auto");
  });
});
