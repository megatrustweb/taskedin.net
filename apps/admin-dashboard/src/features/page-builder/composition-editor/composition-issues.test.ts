import { describe, expect, it } from "vitest";

import { ApiClientError } from "../../../lib/api-client";
import { createAdminTranslator } from "../../../i18n/translator";
import type { AdminEditorIssue } from "../../editor-safety/editor-issues";
import { mapCompositionFailure, resolveCompositionIssueTarget } from "./composition-issues";
import type { SectionEditorSubject } from "./types";

const section: SectionEditorSubject = {
  id: "section-1",
  ownerId: "page-1",
  blockDefinitionId: "block-1",
  blockKey: "home.hero.homeHeroV2",
  blockNameAr: "واجهة",
  blockNameEn: "Hero",
  category: "hero",
  rendererDefinitionId: "renderer-1",
  rendererKey: "hero",
  contentAr: { title: "عنوان" },
  contentEn: { title: "Title" },
  config: { presentation: { preset: "homeHeroV2" } },
  ordering: 0,
  status: "ACTIVE",
  version: 1
};

function issue(fieldPath: string): AdminEditorIssue {
  return { code: "INVALID", fieldPath, message: "Review this field" };
}

describe("resolveCompositionIssueTarget", () => {
  it.each(["trustpilotUrl", "trustpilotExternalLinkKey"])(
    "focuses %s on the Hero content tab",
    (field) => {
      expect(resolveCompositionIssueTarget(issue(`config.${field}`), section)).toEqual({
        tab: "content",
        targetId: `widget-${field}`
      });
    }
  );
  it("opens the advanced tab for translated Image Carousel accessibility controls", () => {
    const slider = {
      ...section,
      rendererKey: "cards_grid",
      config: { presentation: { preset: "showcaseSlider" } }
    };
    expect(resolveCompositionIssueTarget(issue("contentEn.carouselLabel"), slider)).toEqual({
      tab: "advanced",
      targetId: "widget-carouselLabel"
    });
    expect(resolveCompositionIssueTarget(issue("contentAr.title"), slider).tab).toBe("content");
  });

  it("routes localized content to the Content tab and stable bilingual field target", () => {
    expect(resolveCompositionIssueTarget(issue("contentAr.title"), section)).toEqual({
      tab: "content",
      targetId: "widget-title"
    });
  });

  it("routes presentation settings to Style when the renderer exposes that tab", () => {
    expect(resolveCompositionIssueTarget(issue("config.presentation.preset"), section)).toEqual({
      tab: "style",
      targetId: "widget-style-panel"
    });
  });

  it.each(["hero", "blog_post_content", "custom_code"])(
    "routes nested %s fill issues to Style",
    (rendererKey) => {
      expect(
        resolveCompositionIssueTarget(issue("config.sectionBackground.fill.stops.1.color"), {
          ...section,
          rendererKey
        })
      ).toEqual({
        tab: "style",
        targetId: "widget-background-panel"
      });
    }
  );

  it("routes repeated items to their stable collection root", () => {
    const repeatedSection = {
      ...section,
      rendererKey: "logo_grid",
      config: { items: [{ title: "One" }] }
    };
    expect(resolveCompositionIssueTarget(issue("config.items.0.title"), repeatedSection)).toEqual({
      tab: "content",
      targetId: "widget-items"
    });
  });

  it("routes custom-code paths to the mounted CodeMirror targets", () => {
    const customCode = { ...section, rendererKey: "custom_code" };
    expect(resolveCompositionIssueTarget(issue("contentEn.html"), customCode)).toEqual({
      tab: "content",
      targetId: "custom-code-html-en"
    });
    expect(resolveCompositionIssueTarget(issue("config.css"), customCode)).toEqual({
      tab: "content",
      targetId: "custom-code-css"
    });
  });

  it("falls back to the visible inspector panel for unknown paths", () => {
    expect(resolveCompositionIssueTarget(issue("unknown.value"), section)).toEqual({
      tab: "content",
      targetId: "section-inspector-panel"
    });
  });
});

describe("mapCompositionFailure", () => {
  it("maps only safe server issues and never exposes arbitrary backend prose", () => {
    const failure = mapCompositionFailure(
      new ApiClientError("unsafe transport prose", 400, {
        message: "private database message",
        issues: [{ code: "REQUIRED", path: "contentAr.title", sectionId: section.id }]
      }),
      section,
      createAdminTranslator("en")
    );

    expect(failure.issues).toEqual([
      expect.objectContaining({
        code: "REQUIRED",
        fieldId: "widget-title",
        fieldPath: "contentAr.title",
        language: "ar",
        panel: "content",
        sectionId: section.id,
        sectionKey: section.blockKey
      })
    ]);
    expect(JSON.stringify(failure)).not.toContain("private database");
    expect(JSON.stringify(failure)).not.toContain("unsafe transport");
  });
});
