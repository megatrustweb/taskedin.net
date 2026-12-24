import { describe, expect, it } from "vitest";

type Schema = {
  safeParse(input: unknown): { success: boolean };
};

type FeatureDetailContracts = {
  publicFeatureDetailBenefitsContentSchema?: Schema;
  publicFeatureDetailContentSchemaByPreset?: Record<string, Schema>;
  publicFeatureDetailCtaContentSchema?: Schema;
  publicFeatureDetailHeroContentSchema?: Schema;
  publicFeatureDetailMediaContentSchema?: Schema;
  publicFeatureDetailProblemContentSchema?: Schema;
  publicFeatureDetailProcessContentSchema?: Schema;
  publicFeatureDetailRelatedContentSchema?: Schema;
  publicFeatureDetailSettingsSchemaByPreset?: Record<string, Schema>;
};

const contracts = (await import("./index.ts")) as unknown as FeatureDetailContracts;

function required<T>(value: T | undefined, name: string): T {
  expect(value, `${name} must be exported`).toBeDefined();
  return value as T;
}

const item = (id: string) => ({
  id,
  iconKey: "layers",
  title: `Title ${id}`,
  description: `Description ${id}`
});

const trustItem = (id: string) => ({ id, iconKey: "shield", label: `Trust ${id}` });

const heroContent = {
  eyebrow: "Task Management",
  title: "Bring <highlight>every task</highlight> into focus",
  description: "Plan **clear work** with [safe guidance](/features).",
  primaryCtaLabel: "Start free trial",
  secondaryCtaLabel: "See pricing",
  trustItems: [trustItem("free"), trustItem("card"), trustItem("ready")]
};

const problemContent = {
  eyebrow: "The challenge",
  title: "Work slips through the gaps",
  description: "Make ownership visible.",
  problems: Array.from({ length: 5 }, (_, index) => item(`problem-${index + 1}`))
};

const processContent = {
  eyebrow: "How it works",
  title: "From conversation to closed task",
  description: "Use one repeatable workflow.",
  steps: Array.from({ length: 5 }, (_, index) => ({
    id: `step-${index + 1}`,
    title: `Step ${index + 1}`,
    description: `Step description ${index + 1}`
  }))
};

const benefitsContent = {
  eyebrow: "Why Taskedin",
  title: "What changes when work is tracked",
  description: "Move from scattered requests to accountable execution.",
  benefits: Array.from({ length: 6 }, (_, index) => item(`benefit-${index + 1}`)),
  teamTitle: "Built for the way <highlight>real teams</highlight> work",
  teamDescription: "Support every operating rhythm.",
  teamUseCases: Array.from({ length: 6 }, (_, index) => item(`use-case-${index + 1}`))
};

const mediaContent = {
  eyebrow: "In action",
  title: "See how it works",
  description: "Explore three product views.",
  mediaItems: Array.from({ length: 3 }, (_, index) => ({
    id: `media-${index + 1}`,
    title: `Media ${index + 1}`,
    description: `Media description ${index + 1}`,
    mediaId: `feature-media-${index + 1}`,
    ...(index === 0
      ? { actionLabel: "Open feature", actionPageId: "feature-page", openInNewTab: false }
      : {})
  }))
};

const relatedContent = {
  eyebrow: "Explore more",
  title: "Features that work together",
  description: "Continue building your workflow.",
  learnMoreLabel: "Learn more"
};

const ctaContent = {
  eyebrow: "Ready to begin",
  title: "Bring your team's work into <highlight>one place</highlight>",
  description: "Start with a workflow your team can understand.",
  primaryCtaLabel: "Start free trial",
  secondaryCtaLabel: "Contact us",
  trustItems: [trustItem("free"), trustItem("card"), trustItem("ready")]
};

const validContentByPreset = {
  featureDetailHero: heroContent,
  featureDetailProblem: problemContent,
  featureDetailProcess: processContent,
  featureDetailBenefits: benefitsContent,
  featureDetailMedia: mediaContent,
  featureDetailRelated: relatedContent,
  featureDetailCta: ctaContent
};

describe("Feature Detail localized content contracts", () => {
  it("exports all seven strict preset schemas and accepts their complete shapes", () => {
    const schemaByPreset = required(
      contracts.publicFeatureDetailContentSchemaByPreset,
      "publicFeatureDetailContentSchemaByPreset"
    );

    expect(Object.keys(schemaByPreset)).toEqual(Object.keys(validContentByPreset));
    for (const [preset, content] of Object.entries(validContentByPreset)) {
      expect(schemaByPreset[preset]?.safeParse(content).success, preset).toBe(true);
      expect(schemaByPreset[preset]?.safeParse({ ...content, rawHtml: "<script />" }).success).toBe(
        false
      );
    }

    for (const [name, schema] of [
      ["publicFeatureDetailHeroContentSchema", contracts.publicFeatureDetailHeroContentSchema],
      [
        "publicFeatureDetailProblemContentSchema",
        contracts.publicFeatureDetailProblemContentSchema
      ],
      [
        "publicFeatureDetailProcessContentSchema",
        contracts.publicFeatureDetailProcessContentSchema
      ],
      [
        "publicFeatureDetailBenefitsContentSchema",
        contracts.publicFeatureDetailBenefitsContentSchema
      ],
      ["publicFeatureDetailMediaContentSchema", contracts.publicFeatureDetailMediaContentSchema],
      [
        "publicFeatureDetailRelatedContentSchema",
        contracts.publicFeatureDetailRelatedContentSchema
      ],
      ["publicFeatureDetailCtaContentSchema", contracts.publicFeatureDetailCtaContentSchema]
    ] as const) {
      required(schema, name);
    }
  });

  it("allows one to twelve independently ordered cards or steps with unique IDs", () => {
    const schemas = required(
      contracts.publicFeatureDetailContentSchemaByPreset,
      "publicFeatureDetailContentSchemaByPreset"
    );
    for (const [preset, key, base, example] of [
      ["featureDetailProblem", "problems", problemContent, problemContent.problems[0]],
      ["featureDetailProcess", "steps", processContent, processContent.steps[0]],
      ["featureDetailBenefits", "benefits", benefitsContent, benefitsContent.benefits[0]],
      ["featureDetailMedia", "mediaItems", mediaContent, mediaContent.mediaItems[0]],
      ["featureDetailBenefits", "teamUseCases", benefitsContent, benefitsContent.teamUseCases[0]]
    ] as const) {
      const accepts = (items: unknown[]) =>
        schemas[preset]?.safeParse({ ...base, [key]: items }).success;
      const items = Array.from({ length: 13 }, (_, index) => ({
        ...example,
        id: `detail-${index}`
      }));
      expect(accepts(items.slice(0, 1))).toBe(true);
      expect(accepts(items.slice(0, 12))).toBe(true);
      expect(accepts(items)).toBe(false);
      expect(accepts([])).toBe(false);
      expect(accepts([example, example])).toBe(false);
    }
  });

  it("limits colors to six-digit hex and icons to the gallery", () => {
    const schema = required(
      contracts.publicFeatureDetailProblemContentSchema,
      "publicFeatureDetailProblemContentSchema"
    );
    const accepts = (iconColor: string, iconKey = "video-call") =>
      schema.safeParse({
        ...problemContent,
        problems: [{ ...problemContent.problems[0], iconKey, iconColor }]
      }).success;
    expect(accepts("#70Ac35")).toBe(true);
    expect(accepts("#70Ac35", "not-an-icon")).toBe(false);
    expect(accepts("url(https://example.test)")).toBe(false);
  });

  it("allows media-only galleries and enforces a safe single optional tour destination", () => {
    const gallery = required(contracts.publicFeatureDetailMediaContentSchema, "media");
    expect(
      gallery.safeParse({ ...mediaContent, mediaItems: [{ id: "film", mediaId: "movie" }] }).success
    ).toBe(true);
    expect(
      gallery.safeParse({
        ...mediaContent,
        mediaItems: [{ id: "film", title: "<img>", mediaId: "movie" }]
      }).success
    ).toBe(false);
    const hero = required(
      contracts.publicFeatureDetailSettingsSchemaByPreset?.featureDetailHero,
      "hero"
    );
    expect(
      hero.safeParse({
        showBreadcrumb: false,
        showTour: true,
        tourDestination: { pageId: "videos" }
      }).success
    ).toBe(true);
    expect(hero.safeParse({ tourDestination: { pageId: "videos", link: "/about" } }).success).toBe(
      false
    );
    expect(hero.safeParse({ tourDestination: { link: "javascript:alert(1)" } }).success).toBe(
      false
    );
  });

  it("keeps fixed trust counts", () => {
    const schemaByPreset = required(
      contracts.publicFeatureDetailContentSchemaByPreset,
      "publicFeatureDetailContentSchemaByPreset"
    );
    const truncated = [
      ["featureDetailHero", { ...heroContent, trustItems: heroContent.trustItems.slice(1) }],
      ["featureDetailCta", { ...ctaContent, trustItems: ctaContent.trustItems.slice(1) }]
    ] as const;

    for (const [preset, content] of truncated) {
      expect(schemaByPreset[preset]?.safeParse(content).success, preset).toBe(false);
    }
  });

  it("allows only exact non-nested highlight markup and rejects raw HTML", () => {
    const heroSchema = required(
      contracts.publicFeatureDetailHeroContentSchema,
      "publicFeatureDetailHeroContentSchema"
    );

    expect(heroSchema.safeParse(heroContent).success).toBe(true);
    for (const title of [
      "Broken <highlight>title",
      "Empty <highlight></highlight>",
      "Nested <highlight>one <highlight>two</highlight></highlight>",
      "Unsafe <strong>title</strong>"
    ]) {
      expect(heroSchema.safeParse({ ...heroContent, title }).success, title).toBe(false);
    }
    expect(
      heroSchema.safeParse({ ...heroContent, description: "Unsafe <script>alert(1)</script>" })
        .success
    ).toBe(false);
  });

  it("allows at most one managed destination on a media card", () => {
    const schema = required(
      contracts.publicFeatureDetailMediaContentSchema,
      "publicFeatureDetailMediaContentSchema"
    );
    const first = mediaContent.mediaItems[0];

    expect(schema.safeParse(mediaContent).success).toBe(true);
    expect(
      schema.safeParse({
        ...mediaContent,
        mediaItems: [
          { ...first, actionLink: "/features", actionExternalLinkKey: "free_trial" },
          ...mediaContent.mediaItems.slice(1)
        ]
      }).success
    ).toBe(false);
    expect(
      schema.safeParse({
        ...mediaContent,
        mediaItems: [
          { ...first, actionPageId: undefined, actionLink: "javascript:alert(1)" },
          ...mediaContent.mediaItems.slice(1)
        ]
      }).success
    ).toBe(false);
  });
});

describe("Feature Detail settings contracts", () => {
  it("accepts only safe per-preset featureDetail settings", () => {
    const settings = required(
      contracts.publicFeatureDetailSettingsSchemaByPreset,
      "publicFeatureDetailSettingsSchemaByPreset"
    );

    expect(settings.featureDetailHero?.safeParse({ mediaId: "feature-board" }).success).toBe(true);
    expect(settings.featureDetailHero?.safeParse({ mediaId: "../../unsafe" }).success).toBe(false);
    expect(settings.featureDetailHero?.safeParse({ unknown: true }).success).toBe(false);

    expect(
      settings.featureDetailRelated?.safeParse({
        relatedFeaturePageIds: ["page-one", "page-two", "page-three", "page-four"]
      }).success
    ).toBe(true);
    expect(
      settings.featureDetailRelated?.safeParse({
        relatedFeaturePageIds: ["page-one", "page-two", "page-three"]
      }).success
    ).toBe(false);
    expect(
      settings.featureDetailRelated?.safeParse({
        relatedFeaturePageIds: ["page-one", "page-one", "page-three", "page-four"]
      }).success
    ).toBe(false);

    for (const preset of [
      "featureDetailProblem",
      "featureDetailProcess",
      "featureDetailBenefits",
      "featureDetailMedia",
      "featureDetailCta"
    ]) {
      expect(settings[preset]?.safeParse({}).success, preset).toBe(true);
      expect(settings[preset]?.safeParse({ unknown: true }).success, preset).toBe(false);
    }
  });
});
