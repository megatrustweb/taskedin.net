import { describe, expect, it } from "vitest";

import {
  addDefaultMarketingBanner,
  buildPublicHomeCollectionSeed,
  buildPublicHomeSeed,
  publicHomeHeaderConfig,
  publicHomeMediaRoles
} from "./public-home.ts";

const mediaIds = {
  "app-store-badge-apple": "media_apple",
  "app-store-badge-google": "media_google",
  "brand-logo-mark": "media_logo_mark",
  "brand-primary-logo": "media_logo",
  "home-blog-cover-1": "media_blog_1",
  "home-blog-cover-2": "media_blog_2",
  "home-blog-cover-3": "media_blog_3",
  "home-company-profile-background": "media_company_background",
  "home-decision-clarity": "media_decision_clarity",
  "home-decision-makers": "media_decision_makers",
  "home-hero-background": "media_hero_background",
  "home-hero-browser": "media_hero_browser",
  "home-hero-mobile": "media_hero_mobile",
  "home-mobile-showcase": "media_mobile",
  "home-store-download-devices": "media_store_devices",
  "home-platform-capabilities": "media_platform_capabilities",
  "home-solution-slide-marketing": "media_solution_marketing",
  "home-solution-slide-operations": "media_solution_operations",
  "home-solution-slide-product": "media_solution_product",
  "home-solution-slide-sales": "media_solution_sales",
  "home-showcase-card-1": "media_showcase_1",
  "home-showcase-card-2": "media_showcase_2",
  "home-showcase-card-3": "media_showcase_3",
  "home-showcase-card-4": "media_showcase_4",
  "home-showcase-card-5": "media_showcase_5",
  "home-showcase-card-6": "media_showcase_6",
  "home-showcase-card-7": "media_showcase_7",
  "home-showcase-card-8": "media_showcase_8",
  "home-use-cases": "media_use_cases",
  "home-use-case-card-1": "media_use_case_1",
  "home-use-case-card-2": "media_use_case_2",
  "home-use-case-card-3": "media_use_case_3",
  "home-use-case-card-4": "media_use_case_4",
  "home-use-case-card-5": "media_use_case_5",
  "home-use-case-card-6": "media_use_case_6"
};

const approvedOrder = [
  ["hero", "homeHeroV2"],
  ["cards_grid", "showcaseSlider"],
  ["cards_grid", "featuresWheelV2"],
  ["logo_grid", "integrationsOrbit"],
  ["benefits", "mediaSplit"],
  ["benefits", "editorialFeature"],
  ["feature_listing", "capabilityColumns"],
  ["feature_listing", "useCasesSlider"],
  ["pricing_teaser", "default"],
  ["cards_grid", "solutionTabs"],
  ["app_store_links", "mobileShowcase"],
  ["logo_grid", "default"],
  ["cards_grid", "testimonialCarousel"],
  ["blog_listing", "default"],
  ["company_profile_download", "default"],
  ["faq_accordion", "default"],
  ["app_store_links", "storeDownload"],
  ["cta_banner", "default"]
] as const;

describe("buildPublicHomeSeed", () => {
  it("requires all four approved Batch 1 media roles", () => {
    expect(publicHomeMediaRoles).toEqual(
      expect.arrayContaining([
        "home-decision-clarity",
        "home-decision-makers",
        "home-platform-capabilities",
        "home-solution-slide-marketing",
        "home-solution-slide-operations",
        "home-solution-slide-product",
        "home-solution-slide-sales",
        "home-store-download-devices",
        "home-use-cases",
        "home-use-case-card-1",
        "home-use-case-card-2",
        "home-use-case-card-3",
        "home-use-case-card-4",
        "home-use-case-card-5",
        "home-use-case-card-6"
      ])
    );
  });

  it("seeds temporary bilingual marketing-banner copy for Admin replacement", () => {
    expect(publicHomeHeaderConfig).toMatchObject({
      bannerText: {
        ar: "حوّل العمل اليومي إلى تقدّم واضح ونتائج قابلة للقياس مع تاسكدإن.",
        en: "Turn daily work into clear, measurable progress with Taskedin."
      }
    });
  });

  it("adds the temporary banner only to valid header configurations that lack one", () => {
    expect(addDefaultMarketingBanner({ mode: "light", version: 1 })).toMatchObject({
      bannerText: publicHomeHeaderConfig.bannerText,
      mode: "light",
      version: 1
    });

    expect(
      addDefaultMarketingBanner({
        mode: "light",
        version: 1,
        bannerText: { ar: "رسالة مخصصة", en: "Custom message" }
      })
    ).toBeNull();

    expect(
      addDefaultMarketingBanner({
        mode: "light",
        version: 1,
        bannerText: { ar: "", en: "" }
      })
    ).toBeNull();
    expect(addDefaultMarketingBanner({ version: 99 })).toBeNull();
  });

  it("contains no competitor placeholder copy", () => {
    expect(JSON.stringify(buildPublicHomeSeed(mediaIds))).not.toMatch(/monday/i);
  });

  it("builds exactly the approved 18 active Home widgets in order and preset", () => {
    const widgets = buildPublicHomeSeed(mediaIds);

    expect(widgets).toHaveLength(18);
    expect(widgets.map((widget) => [widget.key, widget.config.presentation.preset])).toEqual(
      approvedOrder
    );
    expect(widgets.map((widget) => widget.ordering)).toEqual(
      Array.from({ length: 18 }, (_, index) => index)
    );
    expect(widgets.every((widget) => widget.status === "ACTIVE")).toBe(true);
  });

  it("seeds explicit Figma presentation defaults that remain CMS-editable", () => {
    const widgets = buildPublicHomeSeed(mediaIds);
    const hero = widgets[0].config.presentation;
    const showcase = widgets.find(
      (widget) => widget.config.presentation.preset === "showcaseSlider"
    )?.config.presentation;
    const mobileShowcase = widgets.find(
      (widget) => widget.config.presentation.preset === "mobileShowcase"
    );

    expect(hero).toMatchObject({
      alignment: "center",
      background: "none",
      intensity: 100,
      motion: "reveal",
      preset: "homeHeroV2",
      widgetKey: "hero"
    });
    expect(showcase).toMatchObject({
      background: "none",
      preset: "showcaseSlider",
      widgetKey: "cards_grid"
    });
    expect(mobileShowcase?.config).toMatchObject({
      appStoreExternalLinkKey: "app_store",
      googlePlayExternalLinkKey: "google_play",
      mediaId: "media_mobile",
      presentation: {
        background: "soft",
        preset: "mobileShowcase",
        widgetKey: "app_store_links"
      }
    });
    expect(mobileShowcase?.config).not.toHaveProperty("qrCodeUrl");
    expect(
      widgets
        .filter((widget) =>
          [
            "showcaseSlider",
            "featuresWheelV2",
            "useCasesSlider",
            "solutionTabs",
            "testimonialCarousel"
          ].includes(widget.config.presentation.preset)
        )
        .map((widget) => widget.config.presentation.alignment)
    ).toEqual(["center", "center", "center", "center", "center"]);
    expect(widgets.every((widget) => String(widget.config.presentation.motion) !== "none")).toBe(
      true
    );
  });

  it("uses exact Figma English public headings and separately authored Arabic content", () => {
    const widgets = buildPublicHomeSeed(mediaIds);
    const serializedEnglish = JSON.stringify(widgets.map((widget) => widget.contentEn));
    const useCases = widgets.find(
      (widget) => widget.config.presentation.preset === "useCasesSlider"
    );

    expect(serializedEnglish).toContain("Build [clearer plans / smarter tasks");
    expect(serializedEnglish).toContain("Connect Taskedin to the");
    expect(serializedEnglish).toContain("Turn Daily Work Into Visible Results");
    expect(serializedEnglish).toContain("Turn strategy into visible, accountable execution");
    expect(serializedEnglish).toContain("One platform, built for how teams actually work");
    expect(serializedEnglish).toContain("Choose the plan that moves work forward");
    expect(serializedEnglish).toContain("How teams can work with more clarity");
    expect(serializedEnglish).toContain("Frequently Asked Questions");
    expect(serializedEnglish).toContain("Need Help? We're Here for You.");
    expect(useCases?.contentEn.eyebrow).toBe("USE CASES");
    expect(useCases?.contentAr.eyebrow).toBe("حالات الاستخدام");

    for (const widget of widgets) {
      expect(Object.keys(widget.contentEn).length).toBeGreaterThan(0);
      expect(Object.keys(widget.contentAr).length).toBeGreaterThan(0);
      expect(JSON.stringify(widget.contentEn)).not.toBe(JSON.stringify(widget.contentAr));
      expect(widget.contentEn).not.toBe(widget.contentAr);
    }
  });

  it("seeds two ordered Home FAQ columns with five unique questions each", () => {
    const faq = buildPublicHomeSeed(mediaIds).find(
      (widget) => widget.key === "faq_accordion" && widget.config.presentation.preset === "default"
    );
    const firstColumn = Array.isArray(faq?.config.faqColumnOneIds)
      ? faq.config.faqColumnOneIds
      : [];
    const secondColumn = Array.isArray(faq?.config.faqColumnTwoIds)
      ? faq.config.faqColumnTwoIds
      : [];

    expect(firstColumn).toHaveLength(5);
    expect(secondColumn).toHaveLength(5);
    expect(new Set([...firstColumn, ...secondColumn]).size).toBe(10);
  });

  it("seeds bilingual title accents through inline managed highlights", () => {
    const widgets = buildPublicHomeSeed(mediaIds);
    const serialized = JSON.stringify(widgets);
    const showcase = widgets.find(
      (widget) => widget.config.presentation.preset === "showcaseSlider"
    );

    expect(serialized).not.toContain('"accentText"');
    expect(serialized.match(/<highlight>/g)).toHaveLength(12);
    expect(serialized.match(/<\/highlight>/g)).toHaveLength(12);
    expect(showcase?.contentEn.title).toBe(
      "An integrated system that brings your <highlight>operational processes</highlight> together on a single platform"
    );
    expect(showcase?.contentAr.title).toBe(
      "نظام متكامل يجمع <highlight>عملياتك التشغيلية</highlight> في منصة واحدة"
    );
    for (const expected of [
      "<highlight>with Taskedin</highlight>",
      "<highlight>مع Taskedin</highlight>",
      "<highlight>team.</highlight>",
      "<highlight>فريق.</highlight>",
      "<highlight>Teams</highlight>",
      "<highlight>فرق</highlight>"
    ]) {
      expect(serialized).toContain(expected);
    }
  });

  it("stores only database media IDs in Home data and never docs paths or temporary URLs", () => {
    const serialized = JSON.stringify(buildPublicHomeSeed(mediaIds));

    expect(serialized).toContain("media_mobile");
    expect(serialized).toContain("media_logo_mark");
    expect(serialized).toContain("media_showcase_1");
    expect(serialized).toContain("media_showcase_5");
    expect(serialized).not.toContain("docs/design");
    expect(serialized).not.toContain("figma.com/api/mcp/asset");
    expect(serialized).not.toContain("assets/source-images");
    expect(serialized).not.toContain("assets/product-mockups");
  });

  it("seeds six bilingual illustrative integration categories without partner claims", () => {
    const integrations = buildPublicHomeSeed(mediaIds).find(
      (widget) => widget.config.presentation.preset === "integrationsOrbit"
    );

    expect(integrations?.ordering).toBe(3);
    expect(integrations?.config).toMatchObject({
      localPlaceholder: true,
      primaryCtaExternalLinkKey: "free_trial",
      presentation: {
        background: "gradientGlow",
        motion: "interactive",
        widgetKey: "logo_grid"
      }
    });
    expect(integrations?.contentEn).toMatchObject({
      hubLabel: "Taskedin hub",
      primaryCtaLabel: "Start Free Trial",
      integrations: expect.arrayContaining([
        expect.objectContaining({ id: "calendars", iconKey: "calendar" }),
        expect.objectContaining({ id: "automation", iconKey: "automation" })
      ])
    });
    expect((integrations?.contentEn.integrations as unknown[] | undefined) ?? []).toHaveLength(6);
    expect((integrations?.contentAr.integrations as unknown[] | undefined) ?? []).toHaveLength(6);
    expect(integrations?.contentEn).not.toHaveProperty("statusLabel");
    expect(integrations?.contentAr).not.toHaveProperty("statusLabel");
    expect(integrations?.contentAr).toMatchObject({
      primaryCtaLabel: "ابدأ التجربة المجانية"
    });
    expect(JSON.stringify(integrations)).not.toMatch(/slack|google|microsoft|salesforce/i);
  });

  it("seeds Features Wheel V2 as the only feature-wheel section after the showcase", () => {
    const widgets = buildPublicHomeSeed(mediaIds);
    const v2 = widgets.find((widget) => widget.config.presentation.preset === "featuresWheelV2");

    expect(widgets.some((widget) => widget.config.presentation.preset === "featuresWheelV3")).toBe(
      false
    );
    expect(v2?.ordering).toBe(2);
    expect(v2?.config).toMatchObject({
      initialCardIndex: 0,
      showTerminalCard: true,
      presentation: {
        background: "soft",
        motion: "interactive",
        preset: "featuresWheelV2",
        widgetKey: "cards_grid"
      }
    });
    expect(v2?.contentEn).toMatchObject({
      eyebrow: "EXPLORE FEATURES",
      immersivePresentationLabel: "Taskedin feature explorer",
      title: "Explore every capability from <highlight>one connected view</highlight>",
      terminalCard: {
        ctaLabel: "See all features",
        link: "/features",
        title: "Explore all Taskedin features",
        wheelLabel: "See all features"
      }
    });
    expect(v2?.contentAr).toMatchObject({
      eyebrow: "استكشف المميزات",
      immersivePresentationLabel: "استكشاف مميزات Taskedin",
      terminalCard: {
        ctaLabel: "عرض كل المميزات",
        link: "/features",
        title: "استكشف جميع مميزات Taskedin",
        wheelLabel: "عرض كل المميزات"
      }
    });
    expect(v2?.contentEn).not.toHaveProperty("containedPresentationLabel");
    expect(v2?.contentEn.cards_grid).toHaveLength(8);
    expect(v2?.contentAr.cards_grid).toHaveLength(8);
  });

  it("seeds editable solution tabs with distinct tones and related media sliders", () => {
    const widget = buildPublicHomeSeed(mediaIds).find(
      (candidate) => candidate.config.presentation.preset === "solutionTabs"
    );
    const english = widget?.contentEn.solutions as Array<Record<string, unknown>>;
    const arabic = widget?.contentAr.solutions as Array<Record<string, unknown>>;

    expect(widget?.config).toMatchObject({ autoplay: true, autoplayIntervalMs: 5_000 });
    expect(english.map(({ id }) => id)).toEqual([
      "solution-pmo-operations",
      "solution-marketing",
      "solution-sales-revenue",
      "solution-it-support",
      "solution-product-engineering"
    ]);
    expect(english.map(({ tone }) => tone)).toEqual(["teal", "purple", "blue", "rose", "green"]);
    expect(arabic.map(({ id }) => id)).toEqual(english.map(({ id }) => id));
    for (const solution of english) {
      expect(solution.slides).toHaveLength(3);
      expect(solution).toMatchObject({ externalLinkKey: "free_trial" });
    }
  });

  it("seeds the approved Batch 1 and showcase media as CMS data", () => {
    const widgets = buildPublicHomeSeed(mediaIds);
    const hero = widgets.find((widget) => widget.key === "hero");
    const showcase = widgets.find(
      (widget) => widget.config.presentation.preset === "showcaseSlider"
    );
    const visibility = widgets.find((widget) => widget.config.presentation.preset === "mediaSplit");
    const decisionMakers = widgets.find(
      (widget) => widget.config.presentation.preset === "editorialFeature"
    );
    const capabilities = widgets.find(
      (widget) => widget.config.presentation.preset === "capabilityColumns"
    );
    const useCases = widgets.find(
      (widget) => widget.config.presentation.preset === "useCasesSlider"
    );
    const pricing = widgets.find((widget) => widget.key === "pricing_teaser");
    const solutions = widgets.find(
      (widget) => widget.config.presentation.preset === "solutionTabs"
    );
    const storeDownload = widgets.find(
      (widget) => widget.config.presentation.preset === "storeDownload"
    );
    const supportCta = widgets.find(
      (widget) => widget.key === "cta_banner" && widget.config.presentation.preset === "default"
    );

    expect(hero?.contentEn).toHaveProperty("visual");
    expect(hero?.contentAr).toHaveProperty("visual");
    expect(hero?.contentEn).toMatchObject({
      visual: { alt: "Taskedin dashboard shown in desktop and mobile layouts." }
    });
    expect(hero?.contentEn.title).toContain(
      "Build [clearer plans / smarter tasks / focused teams / aligned goals]"
    );
    expect(hero?.contentAr.title).toContain("[بلوحات معلومات واضحة. / ومتابعة يومية.");
    expect(hero?.contentEn).not.toHaveProperty("phraseLead");
    expect(hero?.contentEn).not.toHaveProperty("phrases");
    expect(hero?.config).toMatchObject({
      desktopMediaId: "media_hero_browser",
      mobileMediaId: "media_hero_mobile",
      primaryCtaExternalLinkKey: "free_trial",
      secondaryCtaLink: "/contact-us"
    });
    expect(hero?.config).not.toHaveProperty("leftOrbMediaId");
    expect(hero?.config).not.toHaveProperty("rightOrbMediaId");
    expect(visibility?.config.mediaId).toBe("media_decision_clarity");
    expect(visibility?.config.presentation).toMatchObject({ background: "soft" });
    expect(visibility?.contentEn).not.toHaveProperty("visual");
    expect(decisionMakers?.config.mediaId).toBe("media_decision_makers");
    expect(decisionMakers?.contentEn).not.toHaveProperty("visual");
    expect(decisionMakers?.contentEn).not.toHaveProperty("impactMetrics");
    expect(decisionMakers?.contentEn).toMatchObject({
      benefits: [],
      description:
        "See what is moving, what is blocked, and where leadership attention matters—without chasing status updates. Taskedin connects goals, work, and reporting in one clear operational view.",
      primaryCtaLabel: "Get Started Free",
      secondaryCtaLabel: "Explore Features",
      title: "Turn strategy into visible, accountable execution"
    });
    expect(decisionMakers?.contentAr).toMatchObject({
      benefits: [],
      primaryCtaLabel: "ابدأ مجانًا",
      secondaryCtaLabel: "استكشف المميزات",
      title: "حوّل الاستراتيجية إلى تنفيذ واضح ومسؤول"
    });
    expect(decisionMakers?.config).toMatchObject({
      primaryCtaExternalLinkKey: "free_trial",
      secondaryCtaLink: "/features"
    });
    expect(
      (
        capabilities?.contentEn.featureHighlights as Array<{
          actionLabel?: string;
          actionLink?: string;
          id?: string;
          mediaId?: string;
          tone?: string;
        }>
      ).map(({ actionLabel, actionLink, id, mediaId, tone }) => ({
        actionLabel,
        actionLink,
        id,
        mediaId,
        tone
      }))
    ).toEqual([
      {
        actionLabel: "Learn more",
        actionLink: "/features/project-task-management",
        id: "capability-task-management",
        mediaId: "media_platform_capabilities",
        tone: "purple"
      },
      {
        actionLabel: "Learn more",
        actionLink: "/features/meetings-decisions",
        id: "capability-meeting-intelligence",
        mediaId: "media_platform_capabilities",
        tone: "teal"
      },
      {
        actionLabel: "Learn more",
        actionLink: "/features/detailed-reports",
        id: "capability-performance-reports",
        mediaId: "media_platform_capabilities",
        tone: "orange"
      },
      {
        actionLabel: "Learn more",
        actionLink: "/features/goals-responsibilities",
        id: "capability-accountability-engine",
        mediaId: "media_platform_capabilities",
        tone: "green"
      },
      {
        actionLabel: "Learn more",
        actionLink: "/features",
        id: "capability-workflow-automation",
        mediaId: "media_platform_capabilities",
        tone: "lavender"
      }
    ]);
    expect(
      (
        useCases?.contentEn.featureHighlights as Array<{
          actionLabel?: string;
          actionLink?: string;
          heading?: string;
          mediaId?: string;
        }>
      ).map(({ actionLabel, actionLink, heading, mediaId }) => ({
        actionLabel,
        actionLink,
        heading,
        mediaId
      }))
    ).toEqual([
      {
        actionLabel: "Explore use case →",
        actionLink: "/features/project-task-management",
        heading: "Coordinate Cross-Team Delivery Without Status Chasing",
        mediaId: "media_use_case_1"
      },
      {
        actionLabel: "Explore use case →",
        actionLink: "/features/meetings-decisions",
        heading: "Turn Decisions Into Owned Next Steps",
        mediaId: "media_use_case_2"
      },
      {
        actionLabel: "Explore use case →",
        actionLink: "/features/detailed-reports",
        heading: "See Progress, Risk, and Results in One View",
        mediaId: "media_use_case_5"
      },
      {
        actionLabel: "Explore use case →",
        actionLink: "/features/time-tracking",
        heading: "Balance Capacity and Track Effort Transparently",
        mediaId: "media_use_case_4"
      },
      {
        actionLabel: "Explore use case →",
        actionLink: "/features/comments-files-updates",
        heading: "Standardize Repeatable Work With Playbooks",
        mediaId: "media_use_case_3"
      },
      {
        actionLabel: "Explore use case →",
        actionLink: "/features/goals-responsibilities",
        heading: "Route Requests and Keep Every Decision Auditable",
        mediaId: "media_use_case_6"
      }
    ]);
    expect(useCases?.contentEn.primaryCtaLabel).toBe("See all →");
    expect(useCases?.contentAr.primaryCtaLabel).toBe("عرض الكل ←");
    expect(useCases?.config).toMatchObject({
      autoplay: true,
      autoplayIntervalMs: 3000,
      loop: true,
      primaryCtaLink: "/features"
    });
    expect(pricing?.contentEn).not.toHaveProperty("plans");
    expect(pricing?.contentAr).not.toHaveProperty("plans");
    expect(pricing?.contentEn.billing).not.toHaveProperty("savingsLabel");
    expect(pricing?.contentAr.billing).not.toHaveProperty("savingsLabel");
    expect(pricing?.contentEn).toMatchObject({
      beforePriceLabel: "Previous price",
      currentPriceLabel: "Current price",
      annualBillingLabel: "Billed annually at",
      featuresLabel: "Included features",
      missingPriceLabel: "Contact us",
      popularLabel: "Most popular"
    });
    expect(pricing?.contentAr).toMatchObject({
      beforePriceLabel: "السعر السابق",
      currentPriceLabel: "السعر الحالي",
      annualBillingLabel: "تُدفع سنويًا بقيمة",
      featuresLabel: "المميزات المشمولة",
      missingPriceLabel: "تواصل معنا",
      popularLabel: "الأكثر شيوعًا"
    });
    expect(pricing?.config).toMatchObject({
      defaultBillingPeriod: "yearly",
      pricingDisplayMode: "annualSavings",
      primaryCtaLink: "/pricing",
      showBillingToggle: true
    });
    expect(storeDownload?.contentEn).not.toHaveProperty("visual");
    expect(storeDownload?.contentAr).not.toHaveProperty("visual");
    expect(storeDownload?.config).toMatchObject({
      mediaId: "media_store_devices",
      presentation: { background: "none" }
    });
    expect(supportCta?.config).toMatchObject({
      primaryCtaExternalLinkKey: "app_support_form",
      presentation: { background: "none" }
    });
    expect(supportCta?.config).not.toHaveProperty("primaryCtaLink");
    expect(
      (showcase?.contentEn.cards_grid as Array<{ imageMediaId?: string }>).map(
        (card) => card.imageMediaId
      )
    ).toEqual([
      "media_showcase_1",
      "media_showcase_2",
      "media_showcase_3",
      "media_showcase_4",
      "media_showcase_5",
      "media_showcase_6",
      "media_showcase_7",
      "media_showcase_8"
    ]);
    expect(showcase?.config).toMatchObject({
      autoplay: true,
      autoplayIntervalMs: 3500,
      loop: true,
      primaryCtaLink: "/features",
      showCounter: true,
      showPagination: false
    });
    expect(showcase?.contentEn).toMatchObject({ primaryCtaLabel: "See All" });
    expect(showcase?.contentAr).toMatchObject({ primaryCtaLabel: "عرض الكل" });
    expect(
      (showcase?.contentEn.cards_grid as Array<{ id: string; title: string }>).map(
        ({ id, title }) => [id, title]
      )
    ).toEqual([
      ["showcase-ai-assistance", "AI Work Assistance"],
      ["showcase-workflow-automation", "Workflow Automation"],
      ["showcase-task-management", "Task Management"],
      ["showcase-meeting-decisions", "Meeting Minutes & Decisions"],
      ["showcase-smart-dashboards", "Smart Dashboards"],
      ["showcase-performance-reports", "Performance Reports"],
      ["showcase-time-tracking", "Time Tracking"],
      ["showcase-approvals", "Approvals"]
    ]);
    expect(showcase?.contentEn).toMatchObject({
      autoplayStartLabel: "Resume showcase animation",
      autoplayStopLabel: "Pause showcase animation",
      carouselLabel: "Taskedin capabilities",
      nextLabel: "Next capability",
      previousLabel: "Previous capability",
      slideLabel: "Capability"
    });
    expect(showcase?.contentAr).toMatchObject({
      autoplayStartLabel: "استئناف حركة عرض المميزات",
      autoplayStopLabel: "إيقاف حركة عرض المميزات مؤقتًا",
      carouselLabel: "مميزات Taskedin",
      nextLabel: "الميزة التالية",
      previousLabel: "الميزة السابقة",
      slideLabel: "ميزة"
    });
    expect(showcase?.config.seedMigrations).toMatchObject({ showcaseContentV4: true });
    for (const language of [showcase?.contentEn, showcase?.contentAr]) {
      const cards = language?.cards_grid as
        | Array<{ ctaLabel?: string; iconMediaId?: string; id?: string; link?: string }>
        | undefined;
      expect(cards).toHaveLength(8);
      expect(cards?.every((card) => Boolean(card.id))).toBe(true);
      expect(cards?.every((card) => Boolean(card.ctaLabel))).toBe(true);
      expect(cards?.every((card) => card.link === "/features")).toBe(true);
      expect(cards?.every((card) => card.iconMediaId === "media_logo_mark")).toBe(true);
      expect(
        cards?.every((card) => Boolean((card as { imageMediaId?: string }).imageMediaId))
      ).toBe(true);
    }
    expect((solutions?.contentEn.solutions as Array<Record<string, unknown>>)[0]).toMatchObject({
      ctaLabel: "Get Started →",
      externalLinkKey: "free_trial"
    });
    expect((solutions?.contentAr.solutions as Array<Record<string, unknown>>)[0]).toMatchObject({
      ctaLabel: "ابدأ الآن ←",
      externalLinkKey: "free_trial"
    });
  });

  it("rejects a missing runtime role instead of persisting an unresolved media binding", () => {
    const incomplete = { ...mediaIds } as Record<string, string>;
    delete incomplete["home-hero-mobile"];

    expect(() => buildPublicHomeSeed(incomplete)).toThrow(/home-hero-mobile/);
  });
});

describe("buildPublicHomeCollectionSeed", () => {
  it("does not retain legacy Home-only feature Page seeds", () => {
    const collections = buildPublicHomeCollectionSeed(mediaIds);

    expect(collections.featurePages).toEqual([]);
  });

  it("binds all three approved Figma blog cards to routeable pages and imported covers", () => {
    const collections = buildPublicHomeCollectionSeed(mediaIds);

    expect(
      collections.blogPosts.map(({ titleEn, excerptEn, coverMediaId, pageKey }) => ({
        titleEn,
        excerptEn,
        coverMediaId,
        pageKey
      }))
    ).toEqual([
      {
        titleEn: "How newsrooms collaborate on breaking stories across timezones",
        excerptEn:
          "A look at the workflows, tools, and rituals that keep global reporting teams aligned-without sacrificing speed or accuracy.",
        coverMediaId: "media_blog_1",
        pageKey: "blogs/local-validation-readiness"
      },
      {
        titleEn: "Localized campaigns in real-time: what works (and what doesn't)",
        excerptEn:
          "Learn how global agencies keep messaging consistent while giving regional teams the autonomy they need to move fast.",
        coverMediaId: "media_blog_2",
        pageKey: "blogs/cms-content-operations"
      },
      {
        titleEn: "Bilingual user journeys: design, document, and ship in one flow",
        excerptEn:
          "Product teams are building experiences for global users. Here's how to keep translation and design in sync from day one.",
        coverMediaId: "media_blog_3",
        pageKey: "blogs/bilingual-user-journeys"
      }
    ]);
    expect(collections.blogPosts.every(({ titleAr, excerptAr }) => titleAr && excerptAr)).toBe(
      true
    );
  });

  it("gives blog cards descending publish offsets so the latest-first API preserves Figma order", () => {
    const collections = buildPublicHomeCollectionSeed(mediaIds);

    expect(collections.blogPosts.map(({ publishedAtOffsetMs }) => publishedAtOffsetMs)).toEqual([
      0, -1000, -2000
    ]);
  });
});
