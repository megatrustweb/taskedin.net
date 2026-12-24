import { describe, expect, it } from "vitest";
import type { z } from "zod";

type RuntimeSchema = z.ZodType<Record<string, unknown>>;

const publicContracts = (await import("./index.ts")) as unknown as {
  publicDeviceHeroContentSchema?: RuntimeSchema;
  publicHomeHeroConfigSchema?: RuntimeSchema;
  publicHomeBlogListingConfigSchema?: RuntimeSchema;
  publicHomeFaqAccordionConfigSchema?: RuntimeSchema;
  publicFeaturesWheelV2ConfigSchema?: RuntimeSchema;
  publicIntegrationsContentSchema?: RuntimeSchema;
  publicPlatformCapabilitiesContentSchema?: RuntimeSchema;
  publicBackdropCarouselContentSchema?: RuntimeSchema;
  publicSolutionTabsConfigSchema?: RuntimeSchema;
  publicSolutionTabsContentSchema?: RuntimeSchema;
  publicShowcaseSliderConfigSchema?: RuntimeSchema;
  publicShowcaseSliderContentSchema?: RuntimeSchema;
};

function requiredSchema(value: RuntimeSchema | undefined, name: string): RuntimeSchema {
  expect(value, `${name} must be exported`).toBeDefined();
  return value as RuntimeSchema;
}

describe("public Home widget contracts", () => {
  it("accepts at most three selected Blog post IDs", () => {
    const schema = requiredSchema(
      publicContracts.publicHomeBlogListingConfigSchema,
      "publicHomeBlogListingConfigSchema"
    );
    const ids = [
      "10000000-0000-4000-8000-000000000001",
      "10000000-0000-4000-8000-000000000002",
      "10000000-0000-4000-8000-000000000003"
    ];

    expect(schema.parse({}).selectedBlogPostIds).toEqual([]);
    expect(schema.parse({ selectedBlogPostIds: ids }).selectedBlogPostIds).toEqual(ids);
    expect(() =>
      schema.parse({
        selectedBlogPostIds: [...ids, "10000000-0000-4000-8000-000000000004"]
      })
    ).toThrow();
    expect(() => schema.parse({ selectedBlogPostIds: ["not-a-blog-id"] })).toThrow();
  });

  it("accepts two ordered Home FAQ columns with six unique items each", () => {
    const schema = requiredSchema(
      publicContracts.publicHomeFaqAccordionConfigSchema,
      "publicHomeFaqAccordionConfigSchema"
    );
    const firstColumn = Array.from({ length: 6 }, (_, index) => `faq-column-one-${index}`);
    const secondColumn = Array.from({ length: 6 }, (_, index) => `faq-column-two-${index}`);

    expect(schema.parse({})).toMatchObject({
      faqColumnOneIds: [],
      faqColumnTwoIds: []
    });
    expect(
      schema.parse({ faqColumnOneIds: firstColumn, faqColumnTwoIds: secondColumn })
    ).toMatchObject({ faqColumnOneIds: firstColumn, faqColumnTwoIds: secondColumn });
    expect(() => schema.parse({ faqColumnOneIds: [...firstColumn, "faq-too-many"] })).toThrow();
    expect(() =>
      schema.parse({ faqColumnOneIds: ["faq-shared"], faqColumnTwoIds: ["faq-shared"] })
    ).toThrow();
    expect(() => schema.parse({ faqColumnOneIds: ["../unsafe"] })).toThrow();
  });

  it("defaults the optional V2 terminal card and includes it in the bounded initial range", () => {
    const schema = requiredSchema(
      publicContracts.publicFeaturesWheelV2ConfigSchema,
      "publicFeaturesWheelV2ConfigSchema"
    );

    expect(schema.parse({})).toMatchObject({ initialCardIndex: 0, showTerminalCard: true });
    expect(schema.parse({ showCardIndex: false }).showCardIndex).toBe(false);
    expect(() => schema.parse({ showCardIndex: "false" })).toThrow();
    expect(schema.parse({ initialCardIndex: 24, showTerminalCard: false })).toMatchObject({
      initialCardIndex: 24,
      showTerminalCard: false
    });
    expect(() => schema.parse({ initialCardIndex: -1 })).toThrow();
    expect(() => schema.parse({ initialCardIndex: 25 })).toThrow();
  });

  it("accepts a bounded integration map and rejects duplicate or unsafe shared values", () => {
    const schema = requiredSchema(
      publicContracts.publicIntegrationsContentSchema,
      "publicIntegrationsContentSchema"
    );
    const integration = (index: number) => ({
      iconKey: "calendar",
      id: `integration-${index}`,
      mediaId: "media-integration-placeholder",
      title: `Integration ${index}`
    });

    expect(
      (
        schema.parse({ integrations: Array.from({ length: 6 }, (_, index) => integration(index)) })
          .integrations as unknown[]
      ).length
    ).toBe(6);
    expect(() =>
      schema.parse({ integrations: Array.from({ length: 13 }, (_, index) => integration(index)) })
    ).toThrow();
    expect(() =>
      schema.parse({ integrations: [integration(1), { ...integration(2), id: "integration-1" }] })
    ).toThrow();
    expect(() =>
      schema.parse({ integrations: [{ ...integration(1), mediaId: "../../unsafe" }] })
    ).toThrow();
    expect(() =>
      schema.parse({ integrations: [{ ...integration(1), iconKey: "unapproved" }] })
    ).toThrow();
  });

  it("accepts allowlisted Hero media references and rejects path-like IDs", () => {
    const schema = requiredSchema(
      publicContracts.publicHomeHeroConfigSchema,
      "publicHomeHeroConfigSchema"
    );

    expect(schema.parse({ desktopMediaId: "media_hero_desktop" })).toMatchObject({
      desktopMediaId: "media_hero_desktop"
    });
    expect(() => schema.parse({ desktopMediaId: "../../secret" })).toThrow();
    const devices = { desktopMediaId: "desktop", mobileMediaId: "phone", primaryCtaLink: "/help" };
    const legacy = {
      ...devices,
      backgroundMediaId: "old-grid",
      leftOrbMediaId: "left",
      rightOrbMediaId: "right"
    };
    expect(schema.parse(legacy)).toEqual(devices);
    expect(legacy.leftOrbMediaId).toBe("left");
  });

  it("stores a complete unique hero group order and drops superseded switches", () => {
    const schema = requiredSchema(
      publicContracts.publicHomeHeroConfigSchema,
      "publicHomeHeroConfigSchema"
    );
    const heroGroupOrder = ["evidence", "trustpilot", "benefits"];
    expect(
      schema.parse({
        heroGroupOrder,
        trustpilotFirst: true,
        trustpilotDemo: true,
        evidenceDemo: true
      })
    ).toEqual({ heroGroupOrder });
    expect(schema.parse({ trustpilotFirst: true })).toEqual({ trustpilotFirst: true });
    for (const order of [
      ["benefits"],
      ["benefits", "trustpilot", "trustpilot"],
      ["other", "benefits", "evidence"]
    ]) {
      expect(() => schema.parse({ heroGroupOrder: order })).toThrow();
    }
  });

  it("keeps image fitting optional and separate for each endorsement image", () => {
    const schema = requiredSchema(
      publicContracts.publicDeviceHeroContentSchema,
      "publicDeviceHeroContentSchema"
    );
    const legacy = { id: "logo", mediaId: "image-one" };
    const mixed = {
      evidenceLogos: [legacy, { id: "photo", mediaId: "image-two", fillCircle: true }]
    };
    expect(schema.parse(mixed)).toEqual(mixed);
    expect(() => schema.parse({ evidenceLogos: [{ ...legacy, fillCircle: "yes" }] })).toThrow();
  });

  it("validates optional slider pause policies independently from autoplay", () => {
    for (const schema of [
      publicContracts.publicSolutionTabsConfigSchema,
      publicContracts.publicShowcaseSliderConfigSchema
    ]) {
      const config = requiredSchema(schema, "carousel playback");
      const settings = {
        pauseOnHover: true,
        pauseOnHold: false,
        loop: false,
        autoplayIntervalMs: 3501
      };
      expect(config.parse(settings)).toMatchObject(settings);
      expect(() => config.parse({ pauseOnHover: "false" })).toThrow();
      expect(() => config.parse({ pauseOnHold: 0 })).toThrow();
    }
  });

  it("validates bounded solution-tab autoplay and structured per-tab media", () => {
    const configSchema = requiredSchema(
      publicContracts.publicSolutionTabsConfigSchema,
      "publicSolutionTabsConfigSchema"
    );
    const contentSchema = requiredSchema(
      publicContracts.publicSolutionTabsContentSchema,
      "publicSolutionTabsContentSchema"
    );

    expect(configSchema.parse({})).toMatchObject({
      autoplay: true,
      autoplayIntervalMs: 5_000
    });
    expect(() => configSchema.parse({ autoplayIntervalMs: 2_999 })).toThrow();
    expect(
      contentSchema.parse({
        carouselLabel: "Taskedin solution gallery",
        solutions: [
          {
            ctaLabel: "Get started",
            externalLinkKey: "free_trial",
            id: "solution-marketing",
            slides: [
              {
                id: "solution-marketing-slide-1",
                label: "Marketing analytics",
                mediaId: "media-marketing"
              }
            ],
            tabLabel: "Marketing",
            tone: "purple"
          }
        ]
      }).solutions
    ).toEqual([expect.objectContaining({ id: "solution-marketing", tone: "purple" })]);
  });

  it("rejects duplicate solution identities, unsafe media, tones, and CTA conflicts", () => {
    const schema = requiredSchema(
      publicContracts.publicSolutionTabsContentSchema,
      "publicSolutionTabsContentSchema"
    );

    expect(() =>
      schema.parse({
        solutions: [
          { id: "duplicate", slides: [], tone: "teal" },
          { id: "duplicate", slides: [], tone: "purple" }
        ]
      })
    ).toThrow();
    expect(() =>
      schema.parse({
        solutions: [
          {
            id: "unsafe-slide",
            slides: [{ id: "slide-1", mediaId: "../../unsafe" }],
            tone: "orange"
          }
        ]
      })
    ).toThrow();
    expect(() =>
      schema.parse({
        solutions: [
          {
            ctaPageId: "page-features",
            externalLinkKey: "free_trial",
            id: "conflicting-destination",
            slides: [],
            tone: "green"
          }
        ]
      })
    ).toThrow();
  });

  it("bounds and defaults showcase autoplay behavior", () => {
    const schema = requiredSchema(
      publicContracts.publicShowcaseSliderConfigSchema,
      "publicShowcaseSliderConfigSchema"
    );

    expect(schema.parse({ autoplay: true, autoplayIntervalMs: 3_500 })).toMatchObject({
      autoplay: true,
      autoplayIntervalMs: 3_500,
      loop: true
    });
    expect(() => schema.parse({ autoplayIntervalMs: 2_999 })).toThrow();
    expect(() => schema.parse({ autoplayIntervalMs: 60_001 })).toThrow();
  });

  it("accepts localized control labels and stable safe cards", () => {
    const schema = requiredSchema(
      publicContracts.publicShowcaseSliderContentSchema,
      "publicShowcaseSliderContentSchema"
    );

    const content = schema.parse({
      carouselLabel: "Taskedin capabilities",
      containedPresentationLabel: "Contained feature explorer",
      immersiveEyebrow: "Capabilities in focus",
      immersivePresentationLabel: "Immersive feature explorer",
      immersiveTitle: "Explore every Taskedin capability",
      previousLabel: "Previous capability",
      nextLabel: "Next capability",
      slideLabel: "Capability",
      autoplayStartLabel: "Resume animation",
      autoplayStopLabel: "Pause animation",
      cards_grid: [
        {
          id: "workflow-automation",
          title: "Workflow automation",
          link: "/features"
        }
      ],
      terminalCard: {
        ctaLabel: "See all features",
        link: "/features",
        title: "Explore all Taskedin features",
        wheelLabel: "See all features"
      }
    });

    expect(content.cards_grid).toEqual([
      expect.objectContaining({ id: "workflow-automation", link: "/features" })
    ]);
    expect(content).toMatchObject({
      containedPresentationLabel: "Contained feature explorer",
      immersiveEyebrow: "Capabilities in focus",
      immersivePresentationLabel: "Immersive feature explorer",
      immersiveTitle: "Explore every Taskedin capability"
    });
    expect(content.terminalCard).toMatchObject({
      link: "/features",
      wheelLabel: "See all features"
    });
  });

  it("rejects duplicate card identities and unsafe links", () => {
    const schema = requiredSchema(
      publicContracts.publicShowcaseSliderContentSchema,
      "publicShowcaseSliderContentSchema"
    );

    expect(() =>
      schema.parse({
        cards_grid: [
          { id: "duplicate", title: "One" },
          { id: "duplicate", title: "Two" }
        ]
      })
    ).toThrow();
    expect(() =>
      schema.parse({
        cards_grid: [{ id: "unsafe", title: "Unsafe", link: "javascript:alert(1)" }]
      })
    ).toThrow();
  });

  it("accepts one managed showcase-card destination and rejects conflicts", () => {
    const schema = requiredSchema(
      publicContracts.publicShowcaseSliderContentSchema,
      "publicShowcaseSliderContentSchema"
    );

    expect(
      schema.parse({
        cards_grid: [
          { ctaLabel: "Explore", ctaPageId: "page-features", id: "managed-page" },
          { ctaLabel: "Try", externalLinkKey: "free_trial", id: "managed-external" }
        ]
      }).cards_grid
    ).toEqual([
      expect.objectContaining({ ctaPageId: "page-features" }),
      expect.objectContaining({ externalLinkKey: "free_trial" })
    ]);
    expect(() =>
      schema.parse({
        cards_grid: [
          {
            ctaPageId: "page-features",
            externalLinkKey: "free_trial",
            id: "conflicting"
          }
        ]
      })
    ).toThrow();
    expect(() =>
      schema.parse({
        cards_grid: [],
        terminalCard: {
          ctaPageId: "page-features",
          externalLinkKey: "free_trial",
          title: "All features"
        }
      })
    ).toThrow();
  });

  it("accepts five synchronized platform capabilities and enforces the six-card maximum", () => {
    const schema = requiredSchema(
      publicContracts.publicPlatformCapabilitiesContentSchema,
      "publicPlatformCapabilitiesContentSchema"
    );
    const capability = (index: number) => ({
      actionLabel: "Learn more",
      actionLink: "/features",
      description: `Capability ${index} description`,
      heading: `Capability ${index}`,
      id: `capability-${index}`,
      mediaId: "home-platform-capabilities",
      title: `Module ${index}`,
      tone: "purple"
    });

    expect(
      (
        schema.parse({
          featureHighlights: Array.from({ length: 5 }, (_, index) => capability(index))
        }).featureHighlights as unknown[]
      ).length
    ).toBe(5);
    expect(() =>
      schema.parse({
        featureHighlights: Array.from({ length: 7 }, (_, index) => capability(index))
      })
    ).toThrow();
    expect(() =>
      schema.parse({
        featureHighlights: [
          {
            actionExternalLinkKey: "free_trial",
            actionLink: "/features",
            id: "conflicting-action",
            tone: "teal"
          }
        ]
      })
    ).toThrow();
  });

  it("rejects duplicate or unsafe platform capability identities", () => {
    const schema = requiredSchema(
      publicContracts.publicPlatformCapabilitiesContentSchema,
      "publicPlatformCapabilitiesContentSchema"
    );
    const valid = { featureHighlights: [{ id: "custom", tone: "#8e5Be4" }] };
    expect(schema.parse(valid)).toEqual(valid);
    const backdrop = requiredSchema(
      publicContracts.publicBackdropCarouselContentSchema,
      "publicBackdropCarouselContentSchema"
    );
    expect(() => backdrop.parse(valid)).toThrow();
    for (const tone of ["#123", "url(asset)", "#aabbcc;", "coffee"]) {
      expect(() => schema.parse({ featureHighlights: [{ id: "custom", tone }] })).toThrow();
    }

    expect(() =>
      schema.parse({
        featureHighlights: [
          { id: "duplicate", mediaId: "safe-media", tone: "teal" },
          { id: "duplicate", mediaId: "safe-media", tone: "purple" }
        ]
      })
    ).toThrow();
    expect(() =>
      schema.parse({
        featureHighlights: [{ id: "safe-card", mediaId: "../../unsafe", tone: "teal" }]
      })
    ).toThrow();
  });
});
