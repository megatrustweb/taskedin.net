import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it } from "vitest";
import {
  blockBackgroundDefault,
  deviceHeroDecorations,
  sectionDecorationKinds,
  type SectionDecorationKind
} from "@taskedin/shared-types-validation/section-background";
import type { JsonObject, PublicPage } from "../../lib/types";
import { preloadHeroDecorations } from "../interaction/home-interaction-islands.client";
import {
  preloadStellarBackground,
  preloadStoreFallingRays
} from "../interaction/background-islands.client";
import { preloadCustomCodeFrame } from "../custom-code/custom-code-frame-island.client";
import { PublicPageRenderer } from "../public-page-renderer";
import { bootstrap, collections, page } from "../widgets/pricing-page-test-fixtures";

beforeAll(async () => {
  await Promise.all([
    preloadHeroDecorations(),
    preloadCustomCodeFrame(),
    preloadStellarBackground(),
    preloadStoreFallingRays()
  ]);
});

function decoration(kind: SectionDecorationKind, animated = false) {
  return { kind, color: "#71509c", scale: 125, opacity: 37, animated };
}

const solid = { type: "solid", color: "#80b3a5" };
const stops = [
  { color: "#a0cece", position: 0 },
  { color: "#184479", position: 100 }
];

function render(
  sectionBackground?: JsonObject,
  key = "inner_hero",
  preset = "pricingHero",
  options: { article?: boolean; preview?: boolean; arabic?: boolean } = {}
) {
  const source: PublicPage = page();
  const first = source.widgets![0]!;
  const custom = key === "custom_code";
  first.id = "11111111-1111-4111-8111-111111111111";
  first.widgetDefinition = { key, id: key, nameAr: "قسم", nameEn: "Section" };
  first.config = {
    ...(custom
      ? {
          version: 1,
          frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 },
          instanceToken: "22222222-2222-4222-8222-222222222222"
        }
      : preset
        ? {
            presentation: {
              widgetKey: key,
              preset,
              background: "gradientGlow",
              ...(preset === "storeDownload" ? { motion: "reveal", intensity: 40 } : {})
            }
          }
        : {}),
    ...(sectionBackground ? { sectionBackground } : {})
  };
  first.contentAr = custom
    ? { version: 1, frameTitle: "محتوى مخصص" }
    : { title: "عنوان القسم", html: "<p>نص</p>" };
  first.contentEn = custom
    ? { version: 1, frameTitle: "Sample" }
    : { title: "Section title", html: "<p>Article text</p>" };
  if (options.article) source.purpose = "BLOG_POST";
  source.widgets = [first];
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={bootstrap}
      collections={collections}
      language={options.arabic ? "ar" : "en"}
      page={source}
      preview={options.preview ? { kind: "composition" } : undefined}
    />
  );
}

describe("section fills and decoration layers", () => {
  it.each([true, false])(
    "reorders and scales original Hero artwork without changing opacity (Arabic %s)",
    (arabic) => {
      const [grid, left, right, shapes] = deviceHeroDecorations();
      const paint = (scale: number, opacity: number) =>
        render(
          { decorations: [shapes!, left!, { ...grid!, scale, opacity }, right!] },
          "hero",
          "homeHeroV2",
          { arabic, preview: true }
        );
      const small = paint(60, 37);
      const large = paint(160, 37);
      for (const markup of [small, large]) {
        expect(markup).toContain("--hero-grid-order:2;--hero-grid-opacity:0.37");
        expect(markup).toContain("--hero-shapes-order:0");
        expect(markup).toMatch(/data-layer="leftOrb"[^>]+z-index:1/);
        expect(markup).toMatch(/data-layer="rightOrb"[^>]+z-index:3/);
        expect(markup.match(/data-hero-decoration-id=/g)).toHaveLength(16);
        expect(markup).toContain('class="home-hero__sine-grid"');
        expect(markup).not.toContain('data-layer="floatingShapes"');
      }
      const density = /data-hero-sine-grid-horizontal="(\d+)"/;
      expect(Number(small.match(density)?.[1])).toBeGreaterThan(Number(large.match(density)?.[1]));
      expect(paint(160, 0)).not.toContain('class="home-hero__sine-grid"');
      const standalone = render(
        { decorations: [{ ...shapes!, scale: 145, opacity: 12, animated: false }] },
        "hero",
        "homeHeroV2",
        { arabic }
      );
      expect(standalone).not.toContain('class="home-hero__sine-grid"');
      expect(standalone).toContain("--hero-shapes-scale:1.45");
      expect(standalone).toContain("--hero-shape-color:rgb(167 139 250 / 11%)");
      expect(standalone.match(/data-hero-decoration-id=/g)).toHaveLength(16);
    }
  );

  it("shows a single reversible mask on Wide Device View and honors explicitly cleared layers", () => {
    const native = render(undefined, "app_store_links", "storeDownload");
    expect(native.match(/class="section-scroll-mask"/g)).toHaveLength(1);
    expect(native).toContain('data-animated="true"');
    expect(render({ decorations: [] }, "app_store_links", "storeDownload")).not.toContain(
      "section-scroll-mask"
    );
    const custom = render({ decorations: [decoration("scrollMask")] });
    expect(custom).toContain('data-layer="scrollMask" data-animated="false"');
    expect(custom).toContain("--mask-alpha:0.37");
    expect(custom).toContain("--mask-scale:1.25");
    expect(
      render({ decorations: [{ ...decoration("scrollMask", true), opacity: 0 }] })
    ).not.toContain("section-scroll-mask");
  });

  it("restores Checklist particles by default and supports the saved About grid independently", () => {
    const [wash] = blockBackgroundDefault("home.benefits.mediaSplit").decorations!;
    const grid = decoration("grid");
    const paint = (decorations?: JsonObject[]) =>
      render({ fill: solid, ...(decorations && { decorations }) }, "benefits", "mediaSplit");
    expect(paint()).toMatch(
      /data-layer="splitGlow"[^>]+opacity:0.11[\s\S]*data-stellar-background="gravity"/
    );
    expect(paint([wash!, grid])).not.toContain("data-stellar-background");
    expect(paint([wash!])).not.toContain('data-layer="grid"');
    expect(paint([grid!])).not.toContain('data-layer="splitGlow"');
    expect(paint([grid!, { ...wash!, opacity: 21 }])).toMatch(
      /data-layer="grid"[\s\S]*data-layer="splitGlow"[^>]+opacity:0.21/
    );
    expect(
      paint([{ kind: "gravity", animated: true, opacity: 35, color: "#71509c", scale: 100 }])
    ).toContain('data-stellar-background="gravity"');
    expect(paint([])).not.toContain('class="section-art"');
  });

  it("keeps native Hero motion when customizing or removing the two orb layers independently", () => {
    const defaults = deviceHeroDecorations();
    const hero = (decorations?: typeof defaults) =>
      render({ fill: solid, ...(decorations && { decorations }) }, "hero", "homeHeroV2", {
        preview: true
      });
    expect(hero()).toMatch(/data-layer="leftOrb"[\s\S]*data-layer="rightOrb"/);
    const customized = hero(
      defaults
        .filter(({ kind }) => kind !== "rightOrb")
        .map((layer) =>
          layer.kind === "leftOrb" ? { ...layer, color: "#237289", opacity: 50, scale: 140 } : layer
        )
    );
    expect(customized).toContain('class="home-hero__backdrop"');
    expect(customized).toContain('data-layer="leftOrb"');
    expect(customized).toContain("--layer-color:#237289;--layer-size:1.4;opacity:0.5");
    expect(customized).not.toContain('data-layer="rightOrb"');
    expect(customized).toContain("#80b3a5");
    const cleared = hero([]);
    expect(cleared).not.toContain('class="home-hero__backdrop"');
    expect(cleared).not.toContain('data-layer="');
    const reordered = hero([decoration("rightOrb"), decoration("leftOrb")]);
    expect(reordered).toMatch(/data-layer="rightOrb"[\s\S]*data-layer="leftOrb"/);
    expect(reordered).not.toContain('class="home-hero__backdrop"');
  });

  it("keeps the original fill and accents independent, including explicit removal", () => {
    const original = render();
    expect(original).not.toContain("data-section-fill");
    expect(original).toContain('data-decoration="gradientGlow"');
    const painted = render({ fill: solid });
    expect(painted).toContain("#80b3a5");
    expect(painted).toContain('data-decoration="gradientGlow"');
    const cleared = render({ decorations: [] });
    expect(cleared).toContain('data-section-decorations="none"');
    expect(cleared).not.toContain("data-section-fill");
    expect(cleared).not.toContain('class="background-decoration"');
    expect(cleared).not.toContain('class="section-art"');
    expect(cleared).toContain('data-background="gradientGlow"');
  });

  it.each(sectionDecorationKinds.filter((kind) => kind !== "scrollMask"))(
    "renders %s as inert static art before client enhancement",
    (kind) => {
      const markup = render({ decorations: [decoration(kind)] });
      expect(markup).toContain('aria-hidden="true" class="section-art"');
      expect(markup).toContain(`data-layer="${kind}"`);
      expect(markup).toContain("--layer-size:1.25");
      expect(markup).toContain("opacity:0.37");
      if (kind === "floatingShapes") {
        expect(markup.match(/data-hero-decoration-id=/g)).toHaveLength(16);
        expect(markup).not.toContain('class="home-hero__sine-grid"');
      }
      expect(markup).not.toContain("data-layer-playing");
      expect(markup).not.toContain('class="background-decoration"');
      const css = readFileSync(
        new URL("../../styles/section-background.css", import.meta.url),
        "utf8"
      );
      expect(css).toContain(`[data-layer="${kind}"]`);
    }
  );

  it("preserves layer order, waits for motion policy, and updates the actual preview", () => {
    const surface = {
      fill: { type: "linear", angle: 127, stops },
      decorations: [decoration("mesh"), decoration("gridDots", true)]
    };
    const markup = render(surface, "hero", "homeHeroV2", { preview: true, arabic: true });
    expect(markup).toContain("عنوان القسم");
    expect(markup).toContain("linear-gradient(127deg, #a0cece 0%, #184479 100%)");
    expect(markup).toMatch(/data-layer="mesh"[\s\S]*data-layer="gridDots"/);
    expect(markup).toContain('data-layer-playing="false"');
    expect(markup).not.toContain('class="home-hero__backdrop"');
  });

  it("keeps the new settings outside the sandbox", () => {
    const markup = render({ fill: solid }, "custom_code", "");
    expect(markup).toContain('class="section-surface"');
    expect(markup).toContain('data-section-fill="solid"');
    expect(markup).toContain("sandbox=");
    expect(markup.match(/#80b3a5/g)).toHaveLength(1);
  });

  it.each(["status_message", "our_platforms", "blog_post_content", "inner_hero"])(
    "supports %s without a presentation preset",
    (key) => {
      const markup = render({ fill: { type: "radial", x: 22, y: 65, stops } }, key, "", {
        article: true
      });
      expect(markup).toContain("radial-gradient(circle at 22% 65%, #a0cece 0%, #184479 100%)");
    }
  );

  it("fails closed for invalid colors, identifiers, or shape values in a draft", () => {
    expect(render({ fill: { type: "solid", color: "url(https://example.org)" } })).toBe(render());
    expect(render({ decorations: [{ ...decoration("grid"), scale: 999 }] })).toBe(render());
    expect(render({ decorations: [{ ...decoration("grid"), kind: "unknown" }] })).toBe(render());
  });
});
