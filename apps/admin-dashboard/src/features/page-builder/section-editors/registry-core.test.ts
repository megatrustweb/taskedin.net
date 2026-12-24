import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";
import { getConfiguredFieldValue, sectionTextRows } from "./field-helpers";
import {
  getWidgetEditorFields,
  getWidgetEditorTabs,
  isPhase3bStructuredWidgetKey,
  managedTextInputHintForField,
  phase3bWidgetEditorKeys
} from "./registry-core";

const customCodeWidget = {
  id: "custom-code",
  ownerId: "page-1",
  blockDefinitionId: "custom-code-block",
  blockKey: "global.custom_code.sandboxed",
  blockNameAr: "كود مخصص",
  blockNameEn: "Custom code",
  category: "content",
  rendererDefinitionId: "custom-code-renderer",
  rendererKey: "custom_code",
  contentAr: {},
  contentEn: {},
  config: {},
  ordering: 0,
  status: "ACTIVE" as const,
  version: 1
};

describe("widget editor registry core", () => {
  it("keeps related articles editable without grid filters, selection or carousel settings", () => {
    expect(getWidgetEditorFields("blog_listing", "blogsRelated").map(({ key }) => key)).toEqual([
      "title",
      "readMoreLabel"
    ]);
  });

  it("keeps the featured rail controls separate from article grid filters and paging", () => {
    const featured = getWidgetEditorFields("blog_listing", "blogsFeatured");
    expect(featured.map(({ key }) => key)).toEqual([
      "featuredLabel",
      "readMoreLabel",
      "featuredLimit",
      "autoplay",
      "loop",
      "pauseOnHover",
      "pauseOnHold",
      "autoplayIntervalMs"
    ]);
    expect(featured.find(({ key }) => key === "autoplayIntervalMs")?.defaultValue).toBe(3500);
    for (const name of ["autoplay", "loop"])
      expect(featured.find(({ key }) => key === name)?.defaultValue).toBe(true);
    expect(featured.find(({ key }) => key === "featuredLimit")).toMatchObject({
      kind: "number",
      min: 0,
      max: 6,
      tab: "content",
      target: "config"
    });
    const limit = featured.find(({ key }) => key === "featuredLimit")!;
    expect(getConfiguredFieldValue(limit, "0")).toBe(0);
    expect(getConfiguredFieldValue(limit, undefined)).toBe(3);
    const grid = getWidgetEditorFields("blog_listing", "blogsIndex");
    expect(grid.map(({ key }) => key)).toEqual(
      expect.arrayContaining([
        "searchPlaceholder",
        "readMoreLabel",
        "tagFilterEnabled",
        "categoriesEnabled"
      ])
    );
    expect(grid.some(({ key }) => key.startsWith("featured"))).toBe(false);
    expect(grid.find(({ key }) => key === "pageSize")).toMatchObject({
      kind: "number",
      min: 1,
      max: 24,
      target: "config"
    });
  });

  it("keeps Feature Detail settings in the structured Content tab without raw Advanced JSON", () => {
    expect(
      getWidgetEditorTabs({
        ...customCodeWidget,
        rendererKey: "feature_detail_hero",
        config: {
          presentation: {
            widgetKey: "feature_detail_hero",
            preset: "featureDetailHero"
          },
          featureDetail: { mediaId: "feature-board" }
        }
      })
    ).toEqual(["content", "style"]);
  });

  it.each([
    [
      "feature_detail_hero",
      "featureDetailHero",
      ["eyebrow", "title", "description", "primaryCta", "secondaryCta"]
    ],
    ["problem_solved", "featureDetailProblem", ["eyebrow", "title", "description"]],
    ["how_it_works", "featureDetailProcess", ["eyebrow", "title", "description"]],
    [
      "benefits",
      "featureDetailBenefits",
      ["eyebrow", "title", "description", "teamTitle", "teamDescription"]
    ],
    ["media_gallery", "featureDetailMedia", ["eyebrow", "title", "description"]],
    [
      "feature_listing",
      "featureDetailRelated",
      ["eyebrow", "title", "description", "learnMoreLabel"]
    ],
    [
      "cta_banner",
      "featureDetailCta",
      ["eyebrow", "title", "description", "primaryCta", "secondaryCta"]
    ]
  ] as const)("exposes structured fields for %s / %s", (widgetKey, preset, keys) => {
    const fields = getWidgetEditorFields(widgetKey, preset);

    expect(fields.map(({ key }) => key)).toEqual(keys);
    expect(fields).not.toContainEqual(expect.objectContaining({ kind: "json" }));
  });

  it("keeps the outer background separate from custom code content and frame options", () => {
    expect(getWidgetEditorTabs(customCodeWidget)).toEqual(["content", "style", "advanced"]);
  });

  it("registers all Phase 3B widget keys", () => {
    expect(phase3bWidgetEditorKeys).toEqual(
      expect.arrayContaining([
        "hero",
        "inner_hero",
        "rich_text",
        "cards_grid",
        "logo_grid",
        "feature_listing",
        "feature_detail_hero",
        "problem_solved",
        "how_it_works",
        "benefits",
        "media_gallery",
        "pricing_teaser",
        "pricing_plans",
        "comparison_table",
        "faq_accordion",
        "blog_listing",
        "blog_post_content",
        "feature_guide",
        "cta_banner",
        "contact_info",
        "service_request_form",
        "app_store_links",
        "company_profile_download",
        "our_platforms",
        "onboarding_videos",
        "policy_rich_text",
        "status_message"
      ])
    );
  });

  it("identifies unknown keys for JSON fallback", () => {
    expect(isPhase3bStructuredWidgetKey("hero")).toBe(true);
    expect(isPhase3bStructuredWidgetKey("unknown")).toBe(false);
  });

  it("combines highlight and rotation help only for supported title-like fields", () => {
    for (const key of ["title", "heading", "subtitle"]) {
      const hint = managedTextInputHintForField(key, "text");
      expect(hint).toContain("[clearer plans / smarter tasks");
      expect(hint).toContain("[clearer / smarter] [plans / tasks]");
      expect(hint).toContain("<highlight>...</highlight>");
      expect(hint).toContain("<highlight>[clearer / smarter]</highlight>");
      expect(hint).not.toContain("taskedin-rotate");
    }
  });

  it("keeps rotation-only help for descriptions and summaries", () => {
    for (const key of ["description", "summary"]) {
      const hint = managedTextInputHintForField(key, "text");
      expect(hint).toContain("[clearer plans / smarter tasks");
      expect(hint).not.toContain("<highlight>");
    }
  });

  it("omits managed highlight help from rich text, CTA, metadata, and configuration fields", () => {
    expect(managedTextInputHintForField("html", "richText")).toBeUndefined();
    expect(managedTextInputHintForField("primaryCtaLabel", "text")).toBeUndefined();
    expect(managedTextInputHintForField("seoTitle", "text")).toBeUndefined();
    expect(managedTextInputHintForField("slug", "text")).toBeUndefined();
    expect(managedTextInputHintForField("autoplay", "boolean")).toBeUndefined();
  });

  it("uses three lines for titles and headings and five for other multiline fields", () => {
    expect(sectionTextRows("title")).toBe(3);
    expect(sectionTextRows("heading")).toBe(3);
    expect(sectionTextRows("description")).toBe(5);
    expect(sectionTextRows("supportNote")).toBe(5);
    const registry = readFileSync(new URL("./families/base-fields.tsx", import.meta.url), "utf8");
    expect(registry).toContain("rows={sectionTextRows(field.key)}");
  });

  it("renders known section actions through the reusable CTA editor", () => {
    const registry = [
      readFileSync(new URL("./families/base-fields.tsx", import.meta.url), "utf8"),
      readFileSync(new URL("./types.ts", import.meta.url), "utf8")
    ].join("\n");

    expect(registry).toContain("<CtaEditor");
    expect(registry).toContain('kind: "cta"');
    expect(registry).not.toContain('label: "Primary internal link"');
  });

  it("uses structured bilingual Contact fields and paired card editors", () => {
    const registry = [
      readFileSync(new URL("./structured-section-editor.tsx", import.meta.url), "utf8"),
      readFileSync(new URL("./families/policy-contact-fields.tsx", import.meta.url), "utf8")
    ].join("\n");

    expect(getWidgetEditorFields("inner_hero", "contactHero").map(({ key }) => key)).toContain(
      "mediaAlt"
    );
    expect(registry).toContain('presentation.preset === "contactHelpPaths"');
    expect(registry).toContain('presentation.preset === "contactServiceRequest"');
    expect(registry).toContain('bilingualText("privacyNotice"');
    expect(registry).toContain('key: "socialExternalLinkKeys"');
    expect(registry).toContain('ariaLabel={t("widgets.contact.trust.title")}');
    expect(registry).toContain('ariaLabel={t("widgets.contact.helpPaths.title")}');
  });

  it("provides a visual three-post Home Blog selector while keeping Blog Index controls scoped", () => {
    const registry = [
      readFileSync(new URL("./structured-section-editor.tsx", import.meta.url), "utf8"),
      readFileSync(new URL("./families/collection-fields.tsx", import.meta.url), "utf8")
    ].join("\n");

    expect(registry).toContain("<HomeBlogSelectionEditor");
    expect(registry).toContain('widget.rendererKey === "blog_listing" && preset === "default"');
    expect(registry).toContain('sectionCta("primary", "View all Blogs action", ["default"])');
    expect(registry).toContain('presets: ["blogsIndex"]');
  });

  it("provides an ordered two-column Home FAQ selector inside the generic Page Builder", () => {
    const registry = [
      readFileSync(new URL("./structured-section-editor.tsx", import.meta.url), "utf8"),
      readFileSync(new URL("./families/collection-fields.tsx", import.meta.url), "utf8")
    ].join("\n");

    expect(registry).toContain("<HomeFaqSelectionEditor");
    expect(registry).toContain('widget.rendererKey === "faq_accordion" && preset === "default"');
    expect(registry).toContain('sectionCta("primary", "View all FAQs action", ["default"])');
    expect(registry).not.toContain('key: "selectedFaqIds"');
  });
});
