import { defaultPublicHeaderConfig, defaultPublicTheme } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type {
  JsonObject,
  PublicBootstrap,
  PublicCollections,
  PublicPage,
  PublicPageWidget
} from "../../lib/types";
import { PublicPageRenderer } from "../public-page-renderer";

const bootstrap: PublicBootstrap = {
  defaultLanguage: "en",
  externalLinks: [],
  footer: [],
  header: defaultPublicHeaderConfig,
  media: [],
  navigation: [],
  routeCatalogue: [],
  theme: defaultPublicTheme,
  validationIssues: []
};

const emptyCollections: PublicCollections = {
  blogPosts: [],
  faqs: [],
  featureCategories: [],
  features: [],
  media: [],
  onboarding: { categories: [], items: [], media: [] },
  pricing: { comparisonRows: [], media: [], modules: [], plans: [] },
  requestTypes: []
};

function legacyWidget(
  key: "company_profile_download" | "onboarding_videos",
  contentEn: JsonObject,
  contentAr: JsonObject,
  config: JsonObject = {}
): PublicPageWidget {
  return {
    config,
    contentAr,
    contentEn,
    id: `legacy-${key}`,
    ordering: 0,
    widgetDefinition: { id: `definition-${key}`, key, nameAr: "قسم", nameEn: "Section" }
  };
}

function renderLegacy(widget: PublicPageWidget, collections = emptyCollections) {
  const page: PublicPage = {
    id: "legacy-page",
    slugAr: "legacy",
    slugEn: "legacy",
    titleAr: "صفحة",
    titleEn: "Page",
    widgets: [widget]
  };
  return renderToStaticMarkup(
    <PublicPageRenderer bootstrap={bootstrap} collections={collections} language="en" page={page} />
  );
}

describe("Legacy widget CTA rendering", () => {
  it("requires managed company-profile copy and a safe destination", () => {
    const managed = renderLegacy(
      legacyWidget(
        "company_profile_download",
        { buttonLabel: "Company profile" },
        {},
        {
          pdfUrl: "https://example.test/company.pdf"
        }
      )
    );
    expect(managed).toContain("Company profile");
    expect(managed).toContain('href="https://example.test/company.pdf"');

    const missingLabel = renderLegacy(
      legacyWidget(
        "company_profile_download",
        {},
        {},
        {
          pdfUrl: "https://example.test/company.pdf"
        }
      )
    );
    expect(missingLabel).not.toContain("Download");
    expect(missingLabel).not.toContain("https://example.test/company.pdf");

    const unsafe = renderLegacy(
      legacyWidget(
        "company_profile_download",
        { buttonLabel: "Company profile" },
        {},
        {
          pdfUrl: "javascript:alert(1)"
        }
      )
    );
    expect(unsafe).not.toContain("javascript:alert(1)");
    expect(unsafe).not.toContain("company_profile_download_click");
  });

  it("uses tutorial labels with widget fallback and omits unavailable actions", () => {
    const baseTutorial = {
      category: null,
      ctaLabelAr: null,
      ctaLabelEn: "Play walkthrough",
      descriptionAr: "وصف",
      descriptionEn: "Description",
      durationSeconds: null,
      id: "tutorial",
      isFeatured: false,
      ordering: 0,
      thumbnailMediaId: null,
      titleAr: "درس",
      titleEn: "Tutorial",
      uploadedMediaId: null,
      videoSourceUrl: "https://example.test/tutorial"
    };
    const videoCollections: PublicCollections = {
      ...emptyCollections,
      onboarding: { categories: [], items: [baseTutorial], media: [] }
    };
    const managed = renderLegacy(
      legacyWidget("onboarding_videos", { title: "Videos", watchLabel: "Watch tutorial" }, {}),
      videoCollections
    );
    expect(managed).toContain("Play walkthrough");
    expect(managed).not.toContain(">Watch<");

    const fallbackCollections: PublicCollections = {
      ...videoCollections,
      onboarding: {
        ...videoCollections.onboarding,
        items: [{ ...baseTutorial, ctaLabelEn: null }]
      }
    };
    const fallback = renderLegacy(
      legacyWidget("onboarding_videos", { title: "Videos", watchLabel: "Watch tutorial" }, {}),
      fallbackCollections
    );
    expect(fallback).toContain("Watch tutorial");

    const unavailableCollections: PublicCollections = {
      ...videoCollections,
      onboarding: {
        ...videoCollections.onboarding,
        items: [{ ...baseTutorial, videoSourceUrl: null }]
      }
    };
    const unavailable = renderLegacy(
      legacyWidget("onboarding_videos", { title: "Videos", watchLabel: "Watch tutorial" }, {}),
      unavailableCollections
    );
    expect(unavailable).not.toContain("Play walkthrough");
    expect(unavailable).not.toContain("href=");
  });
});
