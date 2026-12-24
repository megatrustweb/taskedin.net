import { blockButtonStyles } from "@taskedin/shared-types-validation/button-styles";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import type { JsonObject, SupportedLanguage } from "../../lib/types";
import {
  preloadCapabilitySelector,
  preloadCardCarousel
} from "../interaction/collection-islands.client";
import { preloadHeroDecorations } from "../interaction/home-interaction-islands.client";
import { PublicPageRenderer } from "../public-page-renderer";
import { CmsLink } from "../ui/cms-link";
import { bootstrap, collections } from "./pricing-page-test-fixtures";

beforeAll(async () => {
  await Promise.all([preloadCapabilitySelector(), preloadCardCarousel(), preloadHeroDecorations()]);
});

function markup(
  language: SupportedLanguage,
  key: string,
  preset: string,
  buttonStyles?: JsonObject
) {
  const content = (title: string) => ({
    title,
    primaryCtaLabel: title,
    secondaryCtaLabel: title,
    featureHighlights: [
      { id: "one", title, actionLabel: title, actionLink: "/features" },
      { id: "two", title, actionLabel: title, actionLink: "/features" }
    ]
  });
  const widget = {
    id: "example",
    ordering: 1,
    widgetDefinition: { id: "renderer", key, nameAr: "قسم", nameEn: "Section" },
    contentAr: content("اكتشف المزيد"),
    contentEn: content("Explore"),
    config: {
      presentation: { widgetKey: key, preset },
      primaryCtaLink: "/pricing",
      secondaryCtaLink: "/contact",
      ...(buttonStyles ? { buttonStyles } : {})
    }
  };
  return renderToStaticMarkup(
    <PublicPageRenderer
      language={language}
      bootstrap={bootstrap}
      collections={collections}
      page={{
        id: "home",
        slugAr: "الرئيسية",
        slugEn: "home",
        titleAr: "الرئيسية",
        titleEn: "Home",
        widgets: [widget]
      }}
    />
  );
}

describe("button styles in page markup", () => {
  it("ships a global preset for every selectable style, even on pages without Home blocks", () => {
    const styles = ["block-buttons", "block-button-presets"]
      .map((name) => readFileSync(new URL(`../../styles/${name}.css`, import.meta.url), "utf8"))
      .join("\n");
    for (const style of blockButtonStyles) {
      expect(styles).toContain(`.block-button--${style}`);
      expect(markup("en", "hero", "homeHeroV2", { primary: style })).toContain(
        style === "heroPrimary" ? "cms-link--primary" : `block-button--${style}`
      );
    }
  });

  it("keeps the original responsive action when its own design is selected", () => {
    expect(
      markup("en", "feature_listing", "capabilityColumns", {
        primary: "orbitArrow",
        cards: "accentLink"
      })
    ).toBe(markup("en", "feature_listing", "capabilityColumns"));
    const header = markup("en", "hero", "homeHeroV2", {
      primary: "headerPrimary",
      secondary: "headerOutline"
    });
    expect(header).toContain("block-button--headerPrimary");
    expect(header).toContain("block-button--headerOutline");
  });

  it.each(["عرض ←", "Read →"])("avoids a duplicate ornamental arrow for %s", (label) => {
    const html = renderToStaticMarkup(
      <CmsLink
        buttonStyle="orbitArrow"
        href="/pricing"
        kind="internal"
        state="enabled"
        variant="primary"
      >
        {label}
      </CmsLink>
    );
    expect(html).not.toContain(label);
    expect(html).toContain(label.slice(0, -2));
  });

  it.each(["ar", "en"] as const)("keeps labels and routes with separate styles in %s", (locale) => {
    const html = markup(locale, "hero", "homeHeroV2", {
      primary: "main1",
      secondary: "secondary2"
    });
    expect(html).toContain("block-button--main1");
    expect(html).toContain("block-button--secondary2");
    expect(html).toContain(locale === "ar" ? "اكتشف المزيد" : "Explore");
    expect(html).toContain(locale === "ar" ? 'href="/pricing"' : 'href="/en/pricing"');
    expect(html).toContain(locale === "ar" ? 'href="/contact"' : 'href="/en/contact"');
    expect(markup(locale, "hero", "homeHeroV2", { primary: "bad-style" })).not.toContain(
      "block-button--"
    );
  });

  it.each(["capabilityColumns", "useCasesSlider"])(
    "supports nested and section actions on %s",
    (preset) => {
      const original = markup("en", "feature_listing", preset);
      expect(original).not.toContain("block-button--");
      if (preset === "capabilityColumns") expect(original).toContain("cms-link__arrow-orbit");
      const styled = markup("en", "feature_listing", preset, {
        primary: "main2",
        cards: "secondary1",
        "card:two": "slideArrow"
      });
      expect(styled).toContain("block-button--main2");
      expect(styled).toContain("block-button--secondary1");
      expect(styled).toContain("block-button--slideArrow");
      expect(styled).not.toContain("cms-link__arrow-orbit");
    }
  );
});
