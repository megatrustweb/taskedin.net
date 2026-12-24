import {
  defaultPublicHeaderConfig,
  defaultPublicTheme,
  type PublicMedia
} from "@taskedin/shared-types-validation";
import { readFileSync } from "node:fs";
import postcss, { type Rule } from "postcss";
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
import { preloadAboutOriginTimelineIsland } from "../interaction/about-origin-timeline-island.client";
import {
  preloadAntigravityBackground,
  preloadStellarBackground
} from "../interaction/background-islands.client";
import { preloadAboutCapabilitySelector } from "../interaction/collection-islands.client";

beforeAll(async () => {
  await Promise.all([
    preloadAntigravityBackground(),
    preloadStellarBackground(),
    preloadAboutOriginTimelineIsland(),
    preloadAboutCapabilitySelector()
  ]);
});

function declarationValue(rule: Rule, property: string) {
  for (const node of rule.nodes) {
    if (node.type === "decl" && node.prop === property) return node.value;
  }
  return "";
}

const dashboard: PublicMedia = {
  altTextAr: "لوحة Taskedin",
  altTextEn: "Taskedin dashboard",
  height: 391,
  id: "about-dashboard",
  mimeType: "image/png",
  url: "https://cdn.example.test/about-dashboard.png",
  variants: [],
  width: 945
};

const bootstrap: PublicBootstrap = {
  defaultLanguage: "ar",
  externalLinks: [
    {
      id: "free-trial",
      key: "free_trial",
      labelAr: "التجربة المجانية",
      labelEn: "Free trial",
      openInNewTab: true,
      url: "https://example.test/free-trial",
      visibleInAr: true,
      visibleInEn: true
    }
  ],
  footer: [],
  header: defaultPublicHeaderConfig,
  media: [dashboard],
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

function aboutWidget(
  key: string,
  preset: string,
  ordering: number,
  contentEn: JsonObject,
  contentAr: JsonObject = contentEn,
  config: JsonObject = {}
): PublicPageWidget {
  return {
    config: {
      ...config,
      presentation: { intensity: 35, motion: "reveal", preset, widgetKey: key }
    },
    contentAr,
    contentEn,
    id: `about-${ordering}`,
    ordering,
    widgetDefinition: {
      id: `definition-${key}`,
      key,
      nameAr: "قسم",
      nameEn: "Section"
    }
  };
}

const cards = Array.from({ length: 8 }, (_, index) => ({
  description: `Capability ${index + 1} description`,
  id: `capability-${index + 1}`,
  title: `Capability ${index + 1}`
}));

const widgets: PublicPageWidget[] = [
  aboutWidget(
    "inner_hero",
    "aboutHero",
    0,
    {
      description: "English hero description",
      eyebrow: "About Taskedin",
      mediaAlt: "Dashboard preview",
      primaryCtaLabel: "Start Free Trial",
      secondaryCtaLabel: "See How It Works",
      title: "A platform built for real teams"
    },
    {
      description: "وصف البطل العربي",
      eyebrow: "عن Taskedin",
      mediaAlt: "معاينة اللوحة",
      primaryCtaLabel: "ابدأ التجربة المجانية",
      secondaryCtaLabel: "اكتشف كيف يعمل",
      title: "منصة صُممت لفرق العمل الحقيقية"
    },
    {
      mediaId: "about-dashboard",
      primaryCtaExternalLinkKey: "free_trial",
      secondaryCtaLink: "/about-us#origin"
    }
  ),
  aboutWidget("cards_grid", "aboutReasons", 1, {
    cards_grid: cards.slice(0, 4),
    title: "Why Taskedin"
  }),
  aboutWidget("how_it_works", "aboutOriginTimeline", 2, {
    description: "Origin description",
    steps: cards.slice(0, 3).map((item, index) => ({
      ...item,
      dateLabel: `${2020 + index} · DEMO DATE`,
      label: "Milestone"
    })),
    title: "Where Taskedin started"
  }),
  aboutWidget("rich_text", "aboutStory", 3, {
    bullets: cards.slice(0, 3).map((item) => ({ id: item.id, label: item.title })),
    description: "Story description",
    steps: cards.slice(0, 3).map((item) => ({ ...item, label: item.title })),
    title: "Our story"
  }),
  aboutWidget("cards_grid", "aboutPrinciples", 4, {
    cards_grid: cards.slice(0, 6),
    title: "What we stand for"
  }),
  aboutWidget(
    "benefits",
    "mediaSplit",
    5,
    {
      benefits: [{ id: "visibility", title: "A shared view of ownership and progress" }],
      description: "Checklist description",
      mediaAlt: "Product dashboard",
      primaryCtaLabel: "Explore Features",
      secondaryCtaLabel: "Contact Us",
      title: "A clearer roadmap"
    },
    undefined,
    { mediaId: "about-dashboard", primaryCtaLink: "/features", secondaryCtaLink: "/contact-us" }
  ),
  aboutWidget(
    "cards_grid",
    "aboutCapabilities",
    6,
    {
      cards_grid: cards,
      primaryCtaLabel: "Explore All Features",
      title: "Platform capabilities"
    },
    undefined,
    { primaryCtaLink: "/features" }
  ),
  aboutWidget("cards_grid", "aboutResults", 7, {
    cards_grid: cards.slice(0, 4).map((item) => ({ ...item, value: "TBD" })),
    title: "Results teams notice"
  }),
  aboutWidget("logo_grid", "aboutBrands", 8, {
    description: "Approved logos pending",
    logos: [],
    title: "Trusted across industries"
  }),
  aboutWidget(
    "cta_banner",
    "aboutCta",
    9,
    {
      description: "CTA description",
      primaryCtaLabel: "Start Free Trial",
      secondaryCtaLabel: "Contact Us",
      title: "Ready to make work clearer?"
    },
    undefined,
    { primaryCtaExternalLinkKey: "free_trial", secondaryCtaLink: "/contact-us" }
  )
];

function renderAbout(
  language: SupportedLanguage,
  overrides: Partial<PublicBootstrap> = {},
  sourceWidgets = widgets
) {
  const page: PublicPage = {
    id: "about-page",
    slugAr: "about-us",
    slugEn: "about-us",
    titleAr: "من نحن",
    titleEn: "About",
    widgets: sourceWidgets
  };
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={{ ...bootstrap, ...overrides }}
      collections={collections}
      language={language}
      page={page}
    />
  );
}

describe("About widget renderers", () => {
  it("renders optional decorative badge images and preserves the 19px icon fallback", () => {
    const banner = aboutWidget("cta_banner", "aboutCta", 0, {
      title: "Start now",
      badges: [
        { id: "time", label: "Time", iconMediaId: dashboard.id, iconKey: "clock" },
        { id: "team", label: "Team", iconMediaId: "missing", iconKey: "users" },
        "Work"
      ]
    });
    const markup = renderAbout("en", {}, [banner]);
    expect(markup).toContain('data-media-id="about-dashboard"');
    expect(markup).toContain('sizes="19px"');
    expect(markup).toContain('alt=""');
    expect(markup).not.toContain("lucide-clock");
    expect(markup).toContain("lucide-users");
    expect(markup).toContain("lucide-check");
    expect(markup).toContain('width="19"');
    expect(markup).toContain("Work");
  });

  it("resolves optional managed actions on repeated About cards", () => {
    const managed = aboutWidget("cards_grid", "aboutReasons", 0, {
      cards_grid: [
        {
          ctaLabel: "See capability",
          ctaPageId: "feature-page",
          id: "capability",
          title: "Capability"
        }
      ],
      title: "Reasons"
    });
    const markup = renderAbout(
      "en",
      {
        routeCatalogue: [
          { id: "feature-page", parentId: null, slugAr: "feature", slugEn: "feature" }
        ]
      },
      [managed]
    );

    expect(markup).toContain('href="/en/feature"');
    expect(markup).toContain("See capability");
  });

  it.each(["aboutReasons", "aboutPrinciples"])(
    "keeps the %s primary action below the grid without requiring media",
    (preset) => {
      const source = aboutWidget(
        "cards_grid",
        preset,
        1,
        {
          cards_grid: [{ id: "one", title: "A reason" }],
          title: "Grid",
          primaryCtaLabel: "Explore"
        },
        undefined,
        { primaryCtaLink: "/features" }
      );
      const markup = renderAbout("en", {}, [source]);
      expect(markup).toContain('href="/en/features"');
      expect(markup.indexOf("home-widget__actions")).toBeGreaterThan(markup.indexOf("A reason"));
      expect(markup).not.toContain("about-card__icon");
    }
  );

  it("starts the About hero on first paint without waiting for hydration", () => {
    const hero = renderAbout("ar", {}, [widgets[0]!]);
    expect(hero).toContain('data-motion-state="hero-revealed"');
    expect(hero).not.toContain('data-motion-state="hero-prepared"');
    expect(hero).toContain('fetchPriority="high"');
  });

  it("renders custom hero icons, independent point icons and workspace examples on the server", () => {
    const source = widgets[0]!;
    const markup = renderAbout("en", {}, [
      {
        ...source,
        contentEn: {
          ...(source.contentEn as JsonObject),
          accents: [
            {
              id: "1",
              iconKey: "users",
              iconColor: "#563cb3",
              backgroundColor: "#cbcbff",
              showBackground: false
            },
            { id: "2", iconKey: "badge-check", backgroundColor: "#fceecb" }
          ]
        }
      },
      aboutWidget("rich_text", "aboutStory", 1, {
        title: "How teams work",
        bullets: [{ id: "owners", label: "Owners", iconKey: "users", iconColor: "#7038ad" }]
      }),
      aboutWidget("logo_grid", "aboutBrands", 2, {
        title: "Teams",
        workspaceExamples: [
          {
            id: "1",
            iconKey: "users",
            label: "Customer support",
            description: "Assign requests to owners."
          }
        ]
      })
    ]);
    expect(markup).toContain('data-transparent="true"');
    expect(markup).toContain("color:#563cb3");
    expect(markup).not.toContain("#cbcbff");
    expect(markup).toContain("background-color:#fceecb");
    expect(markup).toContain("about-story__symbol");
    expect(markup).toContain("color:#7038ad");
    expect(markup).toContain("Customer support");
    expect(markup).toContain("Assign requests to owners.");
  });

  it("keeps the pinned timeline separate and honors an empty list of hero decorations", () => {
    const hero = widgets[0]!;
    const withLayers = renderAbout("en", {}, [hero]);
    expect(withLayers).toContain('data-layer="gridDots"');
    const without = renderAbout("en", {}, [
      {
        ...hero,
        config: {
          ...(hero.config as JsonObject),
          sectionBackground: { fill: { type: "solid", color: "#f2ecfa" }, decorations: [] }
        }
      }
    ]);
    expect(without).not.toContain('data-layer="gridDots"');
    expect(without).toContain("#f2ecfa");
    const timeline = renderAbout("en", {}, [widgets[2]!]);
    expect(timeline).toContain("about-origin-timeline__shapes");
    expect(timeline).not.toContain("data-section-decorations");
  });

  it("renders the exact ten-section composition with one H1", () => {
    const markup = renderAbout("en");

    expect(markup.match(/class="section-shell (?:home|about)-section/g)).toHaveLength(10);
    expect(markup.match(/<h1/g)).toHaveLength(1);
    for (const preset of [
      "aboutHero",
      "aboutReasons",
      "aboutOriginTimeline",
      "aboutStory",
      "aboutPrinciples",
      "mediaSplit",
      "aboutCapabilities",
      "aboutResults",
      "aboutBrands",
      "aboutCta"
    ]) {
      expect(markup).toContain(`data-widget-preset="${preset}"`);
    }
    expect(markup).toContain('id="origin"');
  });

  it("keeps all carousel cards in server-rendered HTML and exposes keyboard regions", () => {
    const markup = renderAbout("en");

    for (let index = 1; index <= 8; index += 1) {
      expect(markup).toContain(`Capability ${index}`);
    }
    expect(markup).toContain('data-active-index="0"');
    expect(markup.match(/<details[^>]+about-capability-card[^>]*open/g)).toHaveLength(1);
    expect(markup).toContain('data-capability-selector="about-6"');
    expect(markup).toContain('data-about-origin-timeline="about-2"');
    expect(markup).toContain('data-about-timeline-ready="false"');
    expect(markup).toContain('data-about-timeline-scroll-scope="page"');
    expect(markup).toContain('aria-label="Origin milestones"');
    expect(markup).toContain('tabindex="0"');
    expect(markup).toContain('class="about-origin-timeline__date"');
    expect(markup).toContain("2020 · DEMO DATE");
    expect(markup.match(/class="about-origin-timeline__shape"/g)).toHaveLength(9);

    const viewportStart = markup.indexOf('class="about-origin-timeline__viewport"');
    const shapesStart = markup.indexOf('class="about-origin-timeline__shapes"');
    const introStart = markup.indexOf('class="about-origin-timeline__intro"');
    expect(viewportStart).toBeGreaterThan(-1);
    expect(shapesStart).toBeGreaterThan(viewportStart);
    expect(shapesStart).toBeLessThan(introStart);
  });

  it("uses the Home replay contract for every animated About block", () => {
    const markup = renderAbout("en");

    expect(markup.match(/data-motion-replay="true"/g)).toHaveLength(9);
    expect(markup.match(/data-motion-staged="true"/g)).toHaveLength(1);
    expect(markup.match(/data-motion-sequence="staggered"/g)).toHaveLength(9);
    expect(markup.match(/data-motion-sequence="hero"/g)).toHaveLength(1);
  });

  it("renders approved brands through the reusable accessible marquee", () => {
    const brands = aboutWidget("logo_grid", "aboutBrands", 0, {
      logos: [
        { id: "brand-one", label: "Approved brand one", mediaId: "about-dashboard" },
        { id: "brand-two", label: "Approved brand two", mediaId: "about-dashboard" }
      ],
      title: "Trusted teams"
    });
    const markup = renderAbout("en", {}, [brands]);

    expect(markup).toContain('class="home-logo-marquee"');
    expect(markup).toContain('aria-hidden="true" class="home-logo-marquee__group"');
    expect(markup).toContain("Approved brand one");
    expect(markup).toContain("Approved brand two");
  });

  it("renders independent Arabic content without mirroring product media", () => {
    const markup = renderAbout("ar");

    expect(markup).toContain("منصة صُممت لفرق العمل الحقيقية");
    expect(markup).not.toContain("A platform built for real teams");
    expect(markup).toContain("about-dashboard.png");
    expect(markup).toContain("لوحة Taskedin");
  });

  it("omits unavailable external actions instead of emitting placeholder destinations", () => {
    const markup = renderAbout("en", { externalLinks: [] });

    expect(markup).not.toContain("Start Free Trial</a>");
    expect(markup).not.toContain('href="#"');
    expect(markup).toContain('href="/en/about-us#origin"');
    expect(markup).toContain('href="/en/contact-us"');
  });

  it("renders the approved pending states for unsupported results and logos", () => {
    const markup = renderAbout("en");

    expect(markup.match(/about-card__value">TBD/g)).toHaveLength(4);
    expect(markup).toContain("A shared view of ownership and progress");
    expect(markup).toContain("Customer logos are pending approval and Media Library selection.");
    expect(markup).not.toContain("10,000+");
    expect(markup).not.toContain("Free Forever");
  });

  it("keeps About CSS bounded to approved breakpoints, typography, and reduced motion", () => {
    const css = readFileSync(new URL("../../styles/about-figma.css", import.meta.url), "utf8");

    for (const breakpoint of [600, 840, 1200]) {
      expect(css).toContain(`@media (min-width: ${breakpoint}px)`);
    }
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain(
      "min(var(--about-section-title-size), var(--about-section-title-size-cap, 999px))"
    );
    const actions = readFileSync(
      new URL("../../styles/block-buttons.css", import.meta.url),
      "utf8"
    );
    expect(actions).toContain("--action-height: 48px");
    expect(css).toMatch(
      /\.about-widget \.home-widget__actions \.cms-link\s*\{[^}]*min-block-size: var\(--action-height\)/u
    );
    expect(css).toContain("opacity: 1");
    expect(css).toContain("transition-property: transform");
  });

  it("lets enhanced timeline elevation overflow the rail while decoration stays contained", () => {
    const timelineCss = postcss.parse(
      readFileSync(new URL("../../styles/about-timeline.css", import.meta.url), "utf8")
    );
    const effectsCss = postcss.parse(
      readFileSync(new URL("../../styles/about-timeline-effects.css", import.meta.url), "utf8")
    );
    let enhancedRailOverflow = "";
    let enhancedRowPointerEvents = "";
    let enhancedMarkerPointerEvents = "";
    let decorationOverflow = "";

    timelineCss.walkRules((rule) => {
      if (
        rule.selector ===
          '.about-origin-timeline[data-about-timeline-enhanced="true"] .about-origin-timeline__rail' &&
        rule.parent?.type === "atrule" &&
        rule.parent.params === "(min-width: 840px)"
      ) {
        enhancedRailOverflow = declarationValue(rule, "overflow");
      }
      if (
        rule.selector ===
          '.about-origin-timeline[data-about-timeline-enhanced="true"] .about-origin-timeline__rail li' &&
        rule.parent?.type === "atrule" &&
        rule.parent.params === "(min-width: 840px)"
      ) {
        enhancedRowPointerEvents = declarationValue(rule, "pointer-events");
      }
      if (
        rule.selector ===
          '.about-origin-timeline[data-about-timeline-enhanced="true"] .about-origin-timeline__marker' &&
        rule.parent?.type === "atrule" &&
        rule.parent.params === "(min-width: 840px)"
      ) {
        enhancedMarkerPointerEvents = declarationValue(rule, "pointer-events");
      }
    });
    effectsCss.walkRules((rule) => {
      if (rule.selector === ".about-origin-timeline__shapes") {
        decorationOverflow = declarationValue(rule, "overflow");
      }
    });

    expect(enhancedRailOverflow).toBe("visible");
    expect(enhancedRowPointerEvents).toBe("none");
    expect(enhancedMarkerPointerEvents).toBe("auto");
    expect(decorationOverflow).toBe("hidden");
  });
});
