import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import type { SectionEditorSubject } from "../composition-editor/types";
import { getConfiguredFieldValue, getWidgetEditorFields, getWidgetEditorTabs } from "./registry";

function widget(key: string, config: SectionEditorSubject["config"] = {}): SectionEditorSubject {
  return {
    id: `widget-${key}`,
    ownerId: "page-1",
    blockDefinitionId: `block-${key}`,
    blockKey: `standard.${key}.default`,
    blockNameAr: key,
    blockNameEn: key,
    category: "content",
    rendererDefinitionId: `definition-${key}`,
    rendererKey: key,
    rendererSchema: {},
    contentAr: {},
    contentEn: {},
    config,
    ordering: 0,
    status: "ACTIVE",
    version: 1
  };
}

describe("getWidgetEditorTabs", () => {
  it("pairs the custom code editor with the common section background controls", () => {
    expect(getWidgetEditorTabs(widget("custom_code"))).toEqual(["content", "style", "advanced"]);

    const registry = readFileSync(new URL("./registry.tsx", import.meta.url), "utf8");
    expect(registry).toContain("<CustomCodeEditor");
    expect(registry).toContain("key === CUSTOM_CODE_RENDERER_KEY");
  });

  it("keeps a text-only section focused on content and style", () => {
    expect(getWidgetEditorTabs(widget("rich_text"))).toEqual(["content", "style"]);
  });

  it("keeps managed Hero actions with content instead of an empty behavior tab", () => {
    expect(getWidgetEditorTabs(widget("hero"))).toEqual(["content", "style"]);
  });

  it("provides a background tab without an empty content tab on platforms", () => {
    expect(getWidgetEditorTabs(widget("our_platforms"))).toEqual(["style", "advanced"]);
  });

  it("preserves a content and config fallback for custom definitions", () => {
    expect(getWidgetEditorTabs(widget("custom_section"))).toEqual(["content", "advanced"]);
  });

  it("keeps bilingual Status Message copy and destination in one content tab", () => {
    expect(getWidgetEditorTabs(widget("status_message"))).toEqual(["content", "style"]);
  });
});

describe("getWidgetEditorFields", () => {
  it("exposes all six independent card controls only on the Card Directory", () => {
    const fields = getWidgetEditorFields("feature_listing", "featuresIndexGrid");
    const carousel = getWidgetEditorFields("feature_listing", "useCasesSlider");
    for (const key of [
      "showCardIcon",
      "showCardTitle",
      "showCardCategory",
      "showCardDescription",
      "showCardImage",
      "showCardButton"
    ]) {
      expect(fields.find((field) => field.key === key)).toMatchObject({
        tab: "content",
        target: "config",
        kind: "boolean",
        defaultValue: true
      });
      expect(carousel.some((field) => field.key === key)).toBe(false);
    }
  });

  it("uses typed managed store destinations without exposing a raw QR URL", () => {
    const mobileShowcaseFields = getWidgetEditorFields("app_store_links", "mobileShowcase");
    const storeDownloadFields = getWidgetEditorFields("app_store_links", "storeDownload");

    for (const fields of [mobileShowcaseFields, storeDownloadFields]) {
      expect(fields).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ key: "title", target: "content" }),
          expect.objectContaining({ key: "description", kind: "formattedText" }),
          expect.objectContaining({ key: "mediaId", kind: "media", target: "config" }),
          expect.objectContaining({
            defaultValue: "app_store",
            externalLinkTypes: ["APP_STORE"],
            key: "appStoreExternalLinkKey",
            kind: "externalLink"
          }),
          expect.objectContaining({
            defaultValue: "google_play",
            externalLinkTypes: ["GOOGLE_PLAY"],
            key: "googlePlayExternalLinkKey",
            kind: "externalLink"
          })
        ])
      );
      expect(fields).not.toContainEqual(expect.objectContaining({ key: "qrCodeUrl" }));
    }
  });

  it("keeps the Home support CTA note editable as bilingual content", () => {
    expect(getWidgetEditorFields("cta_banner", "default")).toContainEqual(
      expect.objectContaining({ key: "supportNote", target: "content" })
    );
  });

  it("replaces Home Hero raw CTA fields with managed composite editors", () => {
    const fields = getWidgetEditorFields("hero", "homeHeroV2");

    expect(fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          destination: expect.objectContaining({
            externalLinkKey: "primaryCtaExternalLinkKey",
            linkKey: "primaryCtaLink",
            pageIdKey: "primaryCtaPageId"
          }),
          kind: "cta",
          labelKey: "primaryCtaLabel"
        }),
        expect.objectContaining({ kind: "cta", labelKey: "secondaryCtaLabel" })
      ])
    );
    expect(fields).not.toContainEqual(expect.objectContaining({ label: "Primary internal link" }));
    expect(fields).not.toContainEqual(expect.objectContaining({ key: "primaryCtaLabel" }));
  });

  it("does not expose the dead feature-detail ctaLink field as an editable action", () => {
    expect(getWidgetEditorFields("feature_detail_hero", "default")).not.toContainEqual(
      expect.objectContaining({ key: "ctaLink" })
    );
  });

  it("keeps the Home FAQ action structured and removes the legacy raw selection field", () => {
    const fields = getWidgetEditorFields("faq_accordion", "default");

    expect(fields).toContainEqual(
      expect.objectContaining({
        key: "primaryCta",
        kind: "cta",
        labelKey: "primaryCtaLabel"
      })
    );
    expect(fields).not.toContainEqual(expect.objectContaining({ key: "selectedFaqIds" }));
  });

  it.each([
    ["inner_hero", "contactHero", ["primaryCtaLabel", "secondaryCtaLabel"]],
    ["benefits", "mediaSplit", ["primaryCtaLabel", "secondaryCtaLabel"]],
    ["benefits", "editorialFeature", ["primaryCtaLabel", "secondaryCtaLabel"]],
    ["feature_listing", "capabilityColumns", ["primaryCtaLabel"]],
    ["feature_listing", "useCasesSlider", ["primaryCtaLabel"]],
    ["pricing_teaser", "default", ["primaryCtaLabel"]],
    ["cta_banner", "aboutCta", ["primaryCtaLabel", "secondaryCtaLabel"]],
    ["status_message", "default", ["primaryCtaLabel"]]
  ] as const)("maps %s/%s section actions to composite CTA fields", (widgetKey, preset, labels) => {
    const fields = getWidgetEditorFields(widgetKey, preset);

    for (const labelKey of labels) {
      expect(fields).toContainEqual(expect.objectContaining({ kind: "cta", labelKey }));
      expect(fields).not.toContainEqual(expect.objectContaining({ key: labelKey }));
    }
  });

  it.each(["mediaSplit", "editorialFeature"])(
    "exposes bilingual copy and CMS media for the %s Benefits preset",
    (preset) => {
      const fields = getWidgetEditorFields("benefits", preset);

      expect(fields).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ key: "eyebrow", target: "content" }),
          expect.objectContaining({ key: "title", target: "content" }),
          expect.objectContaining({ key: "description", kind: "formattedText" }),
          expect.objectContaining({ kind: "cta", labelKey: "primaryCtaLabel" }),
          expect.objectContaining({ kind: "cta", labelKey: "secondaryCtaLabel" }),
          expect.objectContaining({ key: "mediaId", kind: "media", target: "config" })
        ])
      );
    }
  );

  it("exposes allowlisted Home Hero content and Media Library fields only for homeHeroV2", () => {
    const homeFields = getWidgetEditorFields("hero", "homeHeroV2");
    const defaultFields = getWidgetEditorFields("hero", "default");

    expect(homeFields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "eyebrow", target: "content" }),
        expect.objectContaining({ key: "desktopMediaId", kind: "media" }),
        expect.objectContaining({ key: "mobileMediaId", kind: "media" })
      ])
    );
    expect(homeFields.map((field) => field.key)).not.toContain("backgroundMediaId");
    expect(homeFields.map((field) => field.key)).not.toContain("leftOrbMediaId");
    expect(homeFields.map((field) => field.key)).not.toContain("rightOrbMediaId");
    expect(defaultFields.some((field) => field.key === "desktopMediaId")).toBe(false);
  });

  it("exposes shared logo-section copy plus preset-specific labels", () => {
    const integrationsFields = getWidgetEditorFields("logo_grid", "integrationsOrbit");
    const defaultFields = getWidgetEditorFields("logo_grid", "default");

    expect(integrationsFields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "eyebrow", target: "content" }),
        expect.objectContaining({ key: "title", target: "content" }),
        expect.objectContaining({ key: "description", kind: "formattedText" }),
        expect.objectContaining({ key: "mapLabel", target: "content" }),
        expect.objectContaining({ key: "hubLabel", target: "content" })
      ])
    );
    expect(integrationsFields.some((field) => field.key === "statusLabel")).toBe(false);
    expect(defaultFields.some((field) => field.key === "mapLabel")).toBe(false);
    expect(defaultFields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "eyebrow", target: "content" }),
        expect.objectContaining({ key: "title", target: "content" }),
        expect.objectContaining({ key: "description", kind: "formattedText" }),
        expect.objectContaining({ key: "metricsLabel", target: "content" })
      ])
    );
    expect(integrationsFields.some((field) => field.key === "metricsLabel")).toBe(false);
  });

  it("exposes localized labels and bounded behavior only for showcaseSlider", () => {
    const showcaseFields = getWidgetEditorFields("cards_grid", "showcaseSlider");
    const defaultFields = getWidgetEditorFields("cards_grid", "default");

    expect(showcaseFields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "carouselLabel", target: "content" }),
        expect.objectContaining({ key: "previousLabel", target: "content" }),
        expect.objectContaining({ key: "nextLabel", target: "content" }),
        expect.objectContaining({ key: "slideLabel", target: "content" }),
        expect.objectContaining({ key: "autoplayStartLabel", target: "content" }),
        expect.objectContaining({ key: "autoplayStopLabel", target: "content" }),
        expect.objectContaining({ key: "autoplay", kind: "boolean", target: "config" }),
        expect.objectContaining({
          key: "autoplayIntervalMs",
          kind: "number",
          min: 3_000,
          max: 60_000,
          step: 500
        }),
        expect.objectContaining({ key: "loop", kind: "boolean", target: "config" })
      ])
    );
    expect(defaultFields.some((field) => field.key === "carouselLabel")).toBe(false);
  });

  it("exposes localized slider controls and bounded autoplay for solutionTabs", () => {
    const fields = getWidgetEditorFields("cards_grid", "solutionTabs");
    const field = (key: string) => {
      const result = fields.find((candidate) => candidate.key === key);
      expect(result).toBeDefined();
      return result!;
    };

    expect(fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "carouselLabel", target: "content" }),
        expect.objectContaining({ key: "previousLabel", target: "content" }),
        expect.objectContaining({ key: "nextLabel", target: "content" }),
        expect.objectContaining({ key: "slideLabel", target: "content" }),
        expect.objectContaining({ key: "autoplay", kind: "boolean", target: "config" }),
        expect.objectContaining({
          key: "autoplayIntervalMs",
          kind: "number",
          min: 3_000,
          max: 60_000,
          step: 500
        })
      ])
    );
    expect(getConfiguredFieldValue(field("autoplay"), undefined)).toBe(true);
    expect(getConfiguredFieldValue(field("autoplayIntervalMs"), undefined)).toBe(5_000);
    expect(fields.some(({ key }) => key === "loop")).toBe(false);
  });

  it("exposes bilingual inputs and the index switch only for Features Wheel V2", () => {
    const v2Fields = getWidgetEditorFields("cards_grid", "featuresWheelV2");
    const v3Fields = getWidgetEditorFields("cards_grid", "featuresWheelV3");

    expect(v2Fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "eyebrow", target: "content" }),
        expect.objectContaining({ key: "title", target: "content" }),
        expect.objectContaining({ key: "carouselLabel", target: "content" }),
        expect.objectContaining({ key: "immersivePresentationLabel", target: "content" }),
        expect.objectContaining({
          defaultValue: true,
          key: "showTerminalCard",
          kind: "boolean",
          target: "config"
        }),
        expect.objectContaining({
          key: "showCardIndex",
          kind: "boolean",
          defaultValue: true,
          target: "config"
        })
      ])
    );
    expect(v2Fields.some((field) => field.key === "containedPresentationLabel")).toBe(false);
    expect(v2Fields.some((field) => field.key === "initialCardIndex")).toBe(false);
    for (const fields of [v2Fields]) {
      expect(fields.some((field) => field.key === "description")).toBe(false);
      expect(fields.some((field) => field.key === "autoplay")).toBe(false);
      expect(fields.some((field) => field.key === "loop")).toBe(false);
      expect(fields.some((field) => field.key === "immersiveEyebrow")).toBe(false);
      expect(fields.some((field) => field.key === "immersiveTitle")).toBe(false);
    }
    for (const key of [
      "carouselLabel",
      "immersivePresentationLabel",
      "showTerminalCard",
      "showCardIndex"
    ]) {
      expect(v3Fields.some((field) => field.key === key)).toBe(false);
    }
  });

  it("shows public showcase defaults for legacy configs without stored behavior values", () => {
    const showcaseFields = getWidgetEditorFields("cards_grid", "showcaseSlider");
    expect(
      showcaseFields
        .filter((field) => field.target === "content" && field.tab === "advanced")
        .map((field) => field.key)
    ).toEqual([
      "carouselLabel",
      "previousLabel",
      "nextLabel",
      "slideLabel",
      "autoplayStartLabel",
      "autoplayStopLabel"
    ]);
    const field = (key: string) => {
      const result = showcaseFields.find((candidate) => candidate.key === key);
      expect(result).toBeDefined();
      return result!;
    };

    expect(getConfiguredFieldValue(field("autoplay"), undefined)).toBe(true);
    expect(getConfiguredFieldValue(field("loop"), undefined)).toBe(true);
    expect(getConfiguredFieldValue(field("autoplayIntervalMs"), undefined)).toBe(3_500);
    expect(getConfiguredFieldValue(field("autoplay"), false)).toBe(false);
  });

  it("exposes bounded Use Cases carousel behavior without pause-button copy", () => {
    const fields = getWidgetEditorFields("feature_listing", "useCasesSlider");
    const field = (key: string) => {
      const result = fields.find((candidate) => candidate.key === key);
      expect(result).toBeDefined();
      return result!;
    };

    expect(fields).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: "carouselLabel", target: "content" }),
        expect.objectContaining({ key: "previousLabel", target: "content" }),
        expect.objectContaining({ key: "nextLabel", target: "content" }),
        expect.objectContaining({ key: "slideLabel", target: "content" }),
        expect.objectContaining({ key: "autoplay", kind: "boolean", target: "config" }),
        expect.objectContaining({
          key: "autoplayIntervalMs",
          kind: "number",
          min: 3_000,
          max: 60_000,
          step: 500
        }),
        expect.objectContaining({ key: "loop", kind: "boolean", target: "config" })
      ])
    );
    expect(fields.some(({ key }) => key === "autoplayStartLabel")).toBe(false);
    expect(fields.some(({ key }) => key === "autoplayStopLabel")).toBe(false);
    expect(getConfiguredFieldValue(field("autoplay"), undefined)).toBe(true);
    expect(getConfiguredFieldValue(field("autoplayIntervalMs"), undefined)).toBe(3_000);
    expect(getConfiguredFieldValue(field("loop"), undefined)).toBe(true);
  });

  it("exposes canonical Home pricing labels without raw plan-selection or local price fields", () => {
    const fields = getWidgetEditorFields("pricing_teaser", "default");

    for (const key of [
      "eyebrow",
      "title",
      "description",
      "monthlyLabel",
      "yearlyLabel",
      "popularLabel",
      "currentPriceLabel",
      "beforePriceLabel",
      "missingPriceLabel",
      "monthlyPeriodLabel",
      "yearlyPeriodLabel",
      "featuresLabel",
      "primaryCta"
    ]) {
      expect(
        fields.some((field) => field.key === key),
        key
      ).toBe(true);
    }
    expect(fields.some((field) => field.key === "selectedPlanIds")).toBe(false);
    expect(fields.some((field) => field.key === "defaultBillingPeriod")).toBe(false);
    expect(fields.some((field) => field.key === "plans")).toBe(false);
  });
});
