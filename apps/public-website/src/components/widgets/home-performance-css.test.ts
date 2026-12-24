import { readStylesheet } from "../../styles/read-stylesheet";
import { readFileSync } from "node:fs";

import postcss, { type Declaration } from "postcss";
import { describe, expect, it } from "vitest";

const css = readStylesheet(new URL("../../styles/home-widgets.css", import.meta.url));
const figmaCss = readStylesheet(new URL("../../styles/home-figma.css", import.meta.url));
const layoutCss = readFileSync(new URL("../../styles/layout.css", import.meta.url), "utf8");
const motionCss = readStylesheet(new URL("../../styles/motion.css", import.meta.url));
const primitivesCss = readFileSync(new URL("../../styles/primitives.css", import.meta.url), "utf8");
const shellCss = readStylesheet(new URL("../../styles/shell.css", import.meta.url));
const tokensCss = readFileSync(new URL("../../styles/tokens.css", import.meta.url), "utf8");
const colorSchemeCss = readFileSync(
  new URL("../../styles/color-scheme.css", import.meta.url),
  "utf8"
);
const solutionOrbSvg = readFileSync(
  new URL("../../../public/backgrounds/taskedin-solution-blur-orb.svg", import.meta.url),
  "utf8"
);
const root = postcss.parse(css);
const figmaRoot = postcss.parse(figmaCss);
const backgroundRoot = postcss.parse(
  readFileSync(new URL("../../styles/section-background.css", import.meta.url), "utf8")
);
const motionRoot = postcss.parse(motionCss);
const shellRoot = postcss.parse(shellCss);
const tokensRoot = postcss.parse(tokensCss);
const colorSchemeRoot = postcss.parse(colorSchemeCss);

function normalizedCssValue(value: string) {
  return value.replace(/\s+/g, " ").replace(/\(\s+/g, "(").replace(/\s+\)/g, ")").trim();
}

function declarations(selector: string) {
  const result = new Map<string, string>();
  root.walkRules((rule) => {
    if (rule.selector.replace(/\s+/g, " ").trim() !== selector) return;
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, declaration.value);
    });
  });
  return result;
}

function declarationsAtMedia(query: string, selector: string) {
  const result = new Map<string, string>();
  figmaRoot.walkAtRules("media", (rule) => {
    if (rule.params !== query) return;
    rule.walkRules((child) => {
      if (child.selector.replace(/\s+/g, " ").trim() !== selector) return;
      child.walkDecls((declaration: Declaration) => {
        result.set(declaration.prop, normalizedCssValue(declaration.value));
      });
    });
  });
  return result;
}

function figmaDeclarations(selector: string, source = figmaRoot) {
  const result = new Map<string, string>();
  source.walkRules((rule) => {
    if (rule.parent?.type === "atrule") return;
    if (normalizedCssValue(rule.selector) !== normalizedCssValue(selector)) return;
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, normalizedCssValue(declaration.value));
    });
  });
  return result;
}

function resolveFigmaPaint(value: string | undefined) {
  const tokens = figmaDeclarations(":where(.site-shell)");
  // Without an explicit branding override the original tint and alpha must survive.
  return value
    ?.replace(
      /var\((--home-[^)]+)\)/g,
      (reference, token: string) => tokens.get(token) ?? reference
    )
    .replace(/var\(--brand-[\w-]+, (#[0-9a-f]+|rgb\([\d ]+\))\)/g, "$1")
    .replace(/color-mix\(\s*in srgb, rgb\(([\d ]+)\) (\d+%), transparent\s*\)/g, "rgb($1 / $2)");
}

function motionDeclarations(selector: string) {
  const result = new Map<string, string>();
  motionRoot.walkRules((rule) => {
    if (rule.parent?.type === "atrule") return;
    if (rule.selector.replace(/\s+/g, " ").trim() !== selector) return;
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
    });
  });
  return result;
}

function tokenDeclarations(selector: string) {
  const result = new Map<string, string>();
  tokensRoot.walkRules((rule) => {
    if (rule.selector !== selector) return;
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
    });
  });
  return result;
}

function colorSchemeDeclarations(selector: string) {
  const result = new Map<string, string>();
  colorSchemeRoot.walkRules((rule) => {
    if (
      !rule.selector
        .split(",")
        .map((part) => part.trim())
        .includes(selector)
    )
      return;
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
    });
  });
  return result;
}

function shellDeclarationsAtMedia(query: string, selector: string) {
  const result = new Map<string, string>();
  shellRoot.walkAtRules("media", (rule) => {
    if (rule.params !== query) return;
    rule.walkRules((child) => {
      if (!child.selectors.some((item) => item.replace(/\s+/g, " ").trim() === selector)) return;
      child.walkDecls((declaration: Declaration) => {
        result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
      });
    });
  });
  return result;
}

function shellDeclarations(selector: string) {
  const result = new Map<string, string>();
  shellRoot.walkRules((rule) => {
    if (rule.parent?.type === "atrule") return;
    if (rule.selector.replace(/\s+/g, " ").trim() !== selector) return;
    rule.walkDecls((declaration: Declaration) => {
      result.set(declaration.prop, declaration.value.replace(/\s+/g, " ").trim());
    });
  });
  return result;
}

function contrastAgainstWhite(hex: string): number {
  const channels = hex
    .slice(1)
    .match(/.{2}/g)
    ?.map((channel) => Number.parseInt(channel, 16) / 255);
  if (!channels || channels.length !== 3) return 0;
  const luminance = channels
    .map((channel) =>
      channel <= 0.04045 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4)
    )
    .reduce((sum, channel, index) => sum + channel * [0.2126, 0.7152, 0.0722][index]!, 0);
  return 1.05 / (luminance + 0.05);
}

describe("Home render containment", () => {
  it("routes Home ink, surfaces, elevation, and Hero fade through adaptive tokens", () => {
    const section = figmaDeclarations(".home-section");
    const heroFade = figmaDeclarations(".home-hero__device-fade");
    const carouselControl = figmaDeclarations(":where(.home-section) .home-carousel__control");
    const capabilityAction = figmaDeclarations(
      ".home-capability-columns > .home-widget__actions--slide-arrow .cms-link--primary"
    );

    expect(section.get("--figma-ink")).toBe("var(--color-text-primary)");
    expect(section.get("--figma-muted")).toBe("var(--color-text-muted)");
    expect(section.get("--figma-line")).toBe("var(--color-line)");
    expect(section.get("--figma-soft")).toBe("var(--color-surface-soft)");
    expect(heroFade.get("background")).toContain("var(--home-hero-fade-start)");
    expect(carouselControl.get("border")).toContain("var(--color-surface)");
    expect(capabilityAction.get("background")).toBe("var(--color-on-dark)");
    expect(figmaCss).toContain('html[data-public-color-scheme="dark"] .home-section');
    expect(figmaCss).toContain('html[data-public-color-scheme="system"] .home-section');
  });

  it("provides the requested Home blocks with matching Dark and System-dark paint roles", () => {
    const dark = figmaDeclarations('html[data-public-color-scheme="dark"] .site-shell');
    const systemDark = declarationsAtMedia(
      "(prefers-color-scheme: dark)",
      'html[data-public-color-scheme="system"] .site-shell'
    );
    const roles = [
      "--home-hero-section-background",
      "--home-hero-orb-opacity",
      "--home-hero-sine-grid-opacity",
      "--home-sine-grid-stroke",
      "--home-sine-grid-glow-leading",
      "--home-sine-grid-glow-peak",
      "--home-sine-grid-glow-trailing",
      "--home-features-card-surface",
      "--home-features-card-copy-surface",
      "--home-features-card-muted",
      "--home-features-card-border",
      "--home-features-card-shadow",
      "--home-features-visual-surface",
      "--home-features-terminal-surface",
      "--home-store-download-background",
      "--home-store-ray-base",
      "--home-store-ray-halo",
      "--home-store-ray-primary",
      "--home-store-ray-secondary",
      "--home-store-ray-canvas-opacity",
      "--home-mobile-showcase-background",
      "--home-mobile-showcase-heading",
      "--home-mobile-showcase-copy",
      "--home-mobile-showcase-badge-surface",
      "--home-mobile-showcase-badge-shadow",
      "--home-mobile-showcase-qr-surface",
      "--home-mobile-showcase-qr-border",
      "--home-mobile-showcase-qr-text",
      "--home-mobile-showcase-qr-muted",
      "--home-pricing-card-background",
      "--home-pricing-card-border",
      "--home-pricing-card-shadow",
      "--home-pricing-plan-text",
      "--home-pricing-copy",
      "--home-pricing-price",
      "--home-pricing-divider",
      "--home-pricing-toggle-surface",
      "--home-pricing-toggle-indicator",
      "--home-pricing-toggle-text",
      "--home-pricing-toggle-active-text",
      "--home-pricing-action-surface",
      "--home-pricing-action-text",
      "--home-pricing-action-border",
      "--home-pricing-action-hover-surface",
      "--home-pricing-action-hover-text",
      "--home-pricing-highlight-background",
      "--home-pricing-highlight-border",
      "--home-pricing-highlight-shadow",
      "--home-pricing-highlight-heading",
      "--home-pricing-highlight-copy",
      "--home-pricing-highlight-muted",
      "--home-pricing-highlight-divider",
      "--home-pricing-highlight-action-surface",
      "--home-pricing-highlight-action-text",
      "--home-pricing-highlight-action-border",
      "--home-pricing-highlight-action-hover-surface",
      "--home-pricing-highlight-action-hover-text",
      "--home-pricing-badge-surface",
      "--home-pricing-badge-text",
      "--home-pricing-badge-border",
      "--home-cta-background",
      "--home-cta-heading",
      "--home-cta-copy",
      "--home-cta-support",
      "--home-cta-action-surface",
      "--home-cta-action-text",
      "--home-cta-action-border",
      "--home-cta-action-shadow",
      "--home-cta-action-hover-surface",
      "--home-cta-action-hover-text"
    ];

    for (const role of roles) {
      expect(dark.has(role), `explicit Dark is missing ${role}`).toBe(true);
      expect(systemDark.get(role), `System-dark differs for ${role}`).toBe(dark.get(role));
    }
    expect(dark.get("--home-hero-section-background")).toContain("var(--color-section)");
    expect(dark.get("--home-features-card-copy-surface")).toContain("var(--color-surface)");
    expect(dark.get("--home-store-download-background")).toContain("var(--color-section)");
    expect(dark.get("--home-hero-sine-grid-opacity")).toBe("0.46");
    expect(dark.get("--home-store-ray-canvas-opacity")).toBe("0.9");
    expect(dark.get("--home-pricing-highlight-muted")).toBe("var(--color-on-dark)");
    expect(dark.get("--home-cta-background")).toContain("var(--color-surface-inset)");
    expect(figmaDeclarations(".home-cta .cms-section-heading__description").get("color")).toBe(
      "var(--home-cta-copy, var(--home-brand-text-itukhj))"
    );
    const ctaParagraph = figmaDeclarations(".home-cta .cms-section-heading__description p");
    expect(ctaParagraph.get("color")?.replace(/\s/g, "")).toBe(
      "var(--home-cta-copy,color-mix(insrgb,var(--color-surface)78%,transparent))"
    );
    expect(ctaParagraph.has("font-size")).toBe(false);
    expect(ctaParagraph.has("margin-block-start")).toBe(false);
    expect(figmaDeclarations(".home-cta .home-cta__support-note").get("color")).toBe(
      "var(--home-cta-support, var(--home-brand-text-16h940v))"
    );
    expect(figmaDeclarations(".home-mobile-showcase").get("background")).toContain(
      "--home-mobile-showcase-background"
    );
    expect(
      figmaDeclarations(".home-mobile-showcase .cms-section-heading__description").get("color")
    ).toContain("--home-mobile-showcase-copy");
    const mobileParagraph = figmaDeclarations(
      ".home-mobile-showcase .cms-section-heading__description :is(p, li)"
    );
    expect(mobileParagraph.get("color")?.replace(/\s/g, "")).toBe(
      "var(--home-mobile-showcase-copy,var(--color-on-dark))"
    );
    expect(mobileParagraph.get("font-size")).toBe("inherit");
    expect(mobileParagraph.has("margin-block-start")).toBe(false);
    expect(figmaDeclarations(".download-qr").get("background")).toContain(
      "--home-mobile-showcase-qr-surface"
    );
    expect(
      figmaDeclarations(
        '.home-store-download__backdrop .home-store-falling-rays[data-falling-rays-ready="true"]'
      ).get("opacity")
    ).toBe("var(--home-store-ray-canvas-opacity, 0.76)");
    expect(
      figmaDeclarations(
        '.site-shell[data-motion-profile="off"] .home-store-download__backdrop .home-store-falling-rays'
      ).get("transition")
    ).toBe("none");
    expect(dark.get("--home-cta-action-text")).toBe("var(--color-text-primary)");
  });

  it("gives Home pricing complete card, highlighted-plan, toggle, and action paint roles", () => {
    const actionHover = declarationsAtMedia(
      "(hover: hover) and (pointer: fine)",
      '.home-pricing__card-cta:hover, .home-pricing__card > .cms-link:not([aria-disabled="true"]):hover'
    );
    expect(figmaDeclarations(".home-pricing__card").get("background")).toContain(
      "--home-pricing-card-background"
    );
    expect(figmaDeclarations(".home-pricing__card").get("border")).toContain(
      "--home-pricing-card-border"
    );
    expect(
      figmaDeclarations('.home-pricing__card[data-highlighted="true"]').get("background")
    ).toContain("--home-pricing-highlight-background");
    expect(figmaDeclarations(".home-pricing__plan-name").get("color")).toContain(
      "--home-pricing-plan-text"
    );
    expect(figmaDeclarations(".home-pricing__description").get("color")).toContain(
      "--home-pricing-copy"
    );
    expect(figmaDeclarations(".home-pricing__card-cta").get("background")).toContain(
      "--home-pricing-action-surface"
    );
    expect(figmaDeclarations(".home-pricing__card > .cms-link").get("background")).toContain(
      "--home-pricing-action-surface"
    );
    expect(figmaDeclarations(".home-pricing__billing").get("background")).toContain(
      "--home-pricing-toggle-surface"
    );
    expect(figmaDeclarations(".home-pricing__billing::before").get("background")).toContain(
      "--home-pricing-toggle-indicator"
    );
    expect(actionHover.get("background")).toBe(
      "var(--home-pricing-action-hover-surface, var(--figma-purple))"
    );
    expect(actionHover.get("color")).toBe(
      "var(--home-pricing-action-hover-text, var(--home-ui-text-xsnxjn))"
    );
  });

  it("preserves a distinct semantic dark tone for every showcase-slider card", () => {
    const darkCard = figmaDeclarations(
      'html[data-public-color-scheme="dark"] .home-showcase-rail .home-card'
    );
    const systemDarkCard = declarationsAtMedia(
      "(prefers-color-scheme: dark)",
      'html[data-public-color-scheme="system"] .home-showcase-rail .home-card'
    );
    const accents = new Set<string>();
    const depths = new Set<string>();

    for (let index = 0; index < 8; index += 1) {
      const card = figmaDeclarations(`.home-showcase-rail .home-card[data-card-index="${index}"]`);
      accents.add(card.get("--home-showcase-card-accent") ?? "");
      depths.add(card.get("--home-showcase-card-depth") ?? "");
    }

    expect(accents).not.toContain("");
    expect(accents.size).toBeGreaterThanOrEqual(6);
    expect(depths).not.toContain("");
    expect(darkCard.get("background")).toContain("--home-showcase-card-accent");
    expect(darkCard.get("background")).toContain("--home-showcase-card-depth");
    expect(systemDarkCard.get("background")).toBe(darkCard.get("background"));
    expect(systemDarkCard.get("border-color")).toBe(darkCard.get("border-color"));
  });

  it("floats the transparent phone above a shorter gradient panel on the soft showcase surface", () => {
    const section = figmaDeclarations(
      ".home-section.home-section--app_store_links--mobileShowcase"
    );
    const panel = figmaDeclarations(".home-mobile-showcase");
    const layout = figmaDeclarations(".home-app-layout--mobile-showcase");
    const media = figmaDeclarations(".home-app-layout--mobile-showcase .home-app-layout__media");
    const image = figmaDeclarations(
      ".home-app-layout--mobile-showcase .home-app-layout__media .cms-media, .home-app-layout--mobile-showcase .home-app-layout__media img"
    );
    const stackedLayout = declarationsAtMedia(
      "(width < 840px)",
      ".home-app-layout--mobile-showcase"
    );
    const expandedLayout = declarationsAtMedia(
      "(840px <= width < 1200px)",
      ".home-app-layout--mobile-showcase"
    );
    const expandedMedia = declarationsAtMedia(
      "(840px <= width < 1200px)",
      ".home-app-layout--mobile-showcase .home-app-layout__media"
    );

    expect(section.get("background")).toBe("var(--color-surface-soft)");
    expect(section.get("overflow")).toBe("clip");
    expect(panel.get("background")).toContain("linear-gradient(");
    expect(panel.get("margin-block-start")).toBe("64px");
    expect(layout.get("min-block-size")).toBe("300px");
    expect(media.get("inline-size")).toBe("min(100%, 200px)");
    expect(media.get("margin-block-start")).toBe("-102px");
    expect(image.get("background")).toBe("transparent");
    expect(image.get("max-block-size")).toBe("402px");
    expect(stackedLayout.get("gap")).toBe("22px");
    expect(stackedLayout.get("padding-block")).toBe("0 24px");
    expect(expandedLayout.get("padding-block-start")).toBe("0");
    expect(expandedMedia.get("align-self")).toBe("center");
    expect(expandedLayout.get("grid-template-columns")).toBe("200px minmax(0, 1fr) 168px");
  });

  it("anchors the phone base while its top follows fine-pointer magnetic motion", () => {
    const magneticMedia = figmaDeclarations(".home-mobile-showcase__magnetic-media");
    const active = figmaDeclarations(
      '.home-mobile-showcase__magnetic-media[data-magnetic-active="true"]'
    );

    expect(magneticMedia.get("transform-origin")).toBe("50% 100%");
    expect(magneticMedia.get("transform")).toContain("--mobile-showcase-magnetic-x");
    expect(magneticMedia.get("transform")).toContain("--mobile-showcase-magnetic-rotate");
    expect(active.get("will-change")).toBe("transform");
  });

  it("keeps the mobile-showcase shadow on the phone body instead of the image canvas", () => {
    const magneticMedia = figmaDeclarations(".home-mobile-showcase__magnetic-media");
    const phoneShadow = figmaDeclarations(".home-mobile-showcase__magnetic-media::before");
    const phoneArtwork = figmaDeclarations(".home-mobile-showcase__magnetic-media .cms-media");
    const phoneImage = figmaDeclarations(".home-mobile-showcase__magnetic-media .cms-media img");
    const hoveredPhoneShadow = declarationsAtMedia(
      "(hover: hover) and (pointer: fine)",
      ".home-section.home-section--app_store_links--mobileShowcase:hover .home-mobile-showcase__magnetic-media::before"
    );
    const reducedMotionPhoneShadow = declarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".home-mobile-showcase__magnetic-media::before"
    );
    const disabledPhoneShadow = figmaDeclarations(
      '.site-shell[data-motion-profile="off"] .home-mobile-showcase__magnetic-media::before'
    );

    expect(magneticMedia.get("isolation")).toBe("isolate");
    expect(magneticMedia.get("position")).toBe("relative");
    expect(phoneShadow.get("inset")).toBe("1.5% 4% 1.5%");
    expect(phoneShadow.get("border-radius")).toBe("28px");
    expect(resolveFigmaPaint(phoneShadow.get("box-shadow"))).toBe(
      "0 18px 22px rgb(27 12 54 / 30%)"
    );
    expect(phoneShadow.get("transition")).toContain("box-shadow var(--motion-duration, 400ms)");
    expect(phoneArtwork.get("position")).toBe("relative");
    expect(phoneArtwork.get("z-index")).toBe("1");
    expect(phoneImage.get("filter")).toBe("none");
    expect(resolveFigmaPaint(hoveredPhoneShadow.get("box-shadow"))).toBe(
      "0 28px 34px rgb(27 12 54 / 44%)"
    );
    expect(resolveFigmaPaint(reducedMotionPhoneShadow.get("box-shadow"))).toBe(
      "0 18px 22px rgb(27 12 54 / 30%)"
    );
    expect(reducedMotionPhoneShadow.get("transition")).toBe("none");
    expect(resolveFigmaPaint(disabledPhoneShadow.get("box-shadow"))).toBe(
      "0 18px 22px rgb(27 12 54 / 30%)"
    );
    expect(disabledPhoneShadow.get("transition")).toBe("none");
  });

  it("presents the mobile showcase QR as a focused, direction-neutral scan card", () => {
    const card = figmaDeclarations(".download-qr");
    const focus = figmaDeclarations(".download-qr:focus-visible");
    const code = figmaDeclarations(".download-qr__code");
    const svg = figmaDeclarations(".download-qr__code svg");

    expect(card.get("background")).toBe(
      "var(--home-mobile-showcase-qr-surface, var(--color-surface))"
    );
    expect(card.get("border")).toBe(
      "1px solid var(--home-mobile-showcase-qr-border, var(--color-line))"
    );
    expect(card.get("color")).toBe(
      "var(--home-mobile-showcase-qr-text, var(--color-text-primary))"
    );
    expect(card.get("box-shadow")).toBe("var(--shadow-floating)");
    expect(card.get("text-decoration")).toBe("none");
    expect(focus.get("outline")).toBe("3px solid var(--color-focus-ring)");
    expect(focus.get("outline-offset")).toBe("4px");
    expect(code.get("direction")).toBe("ltr");
    expect(code.get("isolation")).toBe("isolate");
    expect(code.get("inline-size")).toBe("128px");
    expect(svg.get("block-size")).toBe("128px");
    expect(svg.get("inline-size")).toBe("128px");
  });

  it("presents equal borderless official store buttons without modifying their artwork", () => {
    const group = figmaDeclarations(".home-store-badges--official");
    const link = figmaDeclarations(".home-store-badges--official .cms-link");
    const image = figmaDeclarations(".home-store-badges--official img");
    const googleImage = figmaDeclarations(
      ":where(.home-section) .home-store-badge-artwork--google-play"
    );
    const hover = figmaDeclarations(".home-store-badges--official .cms-link:hover");
    const focus = figmaDeclarations(".home-store-badges--official .cms-link:focus-visible");
    const reducedMotionButton = declarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".home-store-badges--official .cms-link"
    );

    expect(group.get("direction")).toBe("ltr");
    expect(link.get("block-size")).toBe("56px");
    expect(link.get("inline-size")).toBe("148px");
    expect(link.get("border")).toBe("0");
    expect(link.get("border-radius")).toBe("16px");
    expect(link.get("background")).toBe(
      "var(--home-mobile-showcase-badge-surface, var(--home-art-fill-6fut8))"
    );
    expect(link.get("box-shadow")).toBe(
      "var(--home-mobile-showcase-badge-shadow, 0 12px 28px var(--home-art-shadow-1m671no))"
    );
    expect(link.get("justify-content")).toBe("center");
    expect(image.get("block-size")).toBe("44px");
    expect(image.get("max-inline-size")).toBe("100%");
    expect(image.get("object-fit")).toBe("contain");
    expect(googleImage.get("clip-path")).toBe("inset(16.4% 6.35%)");
    expect(googleImage.get("transform")).toBe("scale(1.326)");
    expect(googleImage.get("transform-origin")).toBe("center");
    expect(resolveFigmaPaint(hover.get("box-shadow"))).toBe("0 16px 34px rgb(28 10 61 / 34%)");
    expect(hover.get("transform")).toBe("none");
    expect(focus.get("outline")).toBe("3px solid var(--color-focus-ring)");
    expect(reducedMotionButton.get("transition")).toBe("none");
  });

  it("maps CMS feature-card tones to Figma-aligned surfaces and contains product media", () => {
    expect(
      figmaDeclarations(':where(.home-section) .home-feature-card[data-tone="purple"]').get(
        "--feature-card-accent"
      )
    ).toBe("#8e5be4");
    expect(
      figmaDeclarations(':where(.home-section) .home-feature-card[data-tone="orange"]').get(
        "--feature-card-surface"
      )
    ).toBe("#fff0e5");
    expect(
      resolveFigmaPaint(
        figmaDeclarations(".home-capability-columns .home-feature-card").get("background")
      )
    ).toBe("#282230");
    expect(figmaDeclarations(".home-use-cases-rail .home-feature-card").get("background")).toBe(
      "var(--feature-card-surface)"
    );
    expect(
      figmaDeclarations(":where(.home-section) .home-feature-card__media .cms-media img").get(
        "object-fit"
      )
    ).toBe("contain");
    expect(
      figmaDeclarations(".home-capability-columns .home-feature-card__media .cms-media img").get(
        "block-size"
      )
    ).toBe("100%");
  });

  it("uses exact desktop capability geometry and an open-image treatment without a panel frame", () => {
    const selectorSpacing = figmaDeclarations(
      ".home-section:not(.home-section--hero--homeHeroV2) .home-capability-selector"
    );
    const desktopCard = declarationsAtMedia(
      "(min-width: 1200px)",
      ".home-capability-columns .home-feature-card"
    );
    const desktopExpanded = declarationsAtMedia(
      "(min-width: 1200px)",
      '.home-capability-columns .home-feature-card[data-capability-state="expanded"]'
    );
    const desktopLabel = declarationsAtMedia(
      "(min-width: 1200px)",
      '.home-capability-columns .home-feature-card[data-capability-state="condensed"] .home-feature-card__label'
    );
    const desktopTitle = declarationsAtMedia(
      "(min-width: 1200px)",
      ".home-capability-columns .home-feature-card__title"
    );
    const condensedTitle = declarationsAtMedia(
      "(min-width: 1200px)",
      '.home-capability-columns .home-feature-card[data-capability-state="condensed"] .home-feature-card__title'
    );
    const desktopPanel = declarationsAtMedia(
      "(min-width: 1200px)",
      ".home-capability-columns .home-feature-card__expanded-panel"
    );
    const desktopCopy = declarationsAtMedia(
      "(min-width: 1200px)",
      ".home-capability-columns .home-feature-card__copy"
    );
    const desktopCopyText = declarationsAtMedia(
      "(min-width: 1200px)",
      ".home-capability-columns .home-feature-card__copy-reveal"
    );
    const desktopExpandedCopyText = declarationsAtMedia(
      "(min-width: 1200px)",
      '.home-capability-columns .home-feature-card[data-capability-state="expanded"] .home-feature-card__copy-reveal'
    );
    const media = figmaDeclarations(".home-capability-columns .home-feature-card__media");

    expect(selectorSpacing.get("gap")).toBe("10px");
    expect(desktopCard.get("block-size")).toBe("460px");
    expect(desktopCard.get("flex")).toBe("0 0 120px");
    expect(desktopCard.get("inline-size")).toBe("auto");
    expect(desktopExpanded.get("block-size")).toBe("460px");
    expect(desktopExpanded.get("flex")).toBe(
      "0 0 calc(100% - var(--capability-condensed-space, 520px))"
    );
    expect(desktopExpanded.get("grid-template-rows")).toBe("minmax(0, 1fr)");
    expect(desktopExpanded.get("min-block-size")).toBe("460px");
    expect(desktopExpanded.get("padding")).toBe("0");
    expect(desktopLabel.get("font-size")).toBe("9px");
    expect(desktopLabel.get("text-align")).toBe("center");
    expect(desktopTitle.get("transition")).toContain(
      "transform var(--capability-transition-duration"
    );
    expect(desktopTitle.get("--title-turn")).toBe("-90deg");
    expect(condensedTitle.get("transform")).toContain("rotate(var(--title-turn))");
    expect(desktopPanel.get("block-size")).toBe("100%");
    expect(desktopPanel.get("display")).toBe("grid");
    expect(desktopPanel.get("grid-template-columns")).toBe("minmax(0, 0.75fr) minmax(0, 1.25fr)");
    expect(desktopPanel.get("grid-template-rows")).toBe("minmax(0, 1fr)");
    expect(desktopPanel.get("inline-size")).toContain("100cqi - var(--capability-condensed-space");
    expect(desktopPanel.get("inset")).toBe("0");
    expect(desktopPanel.get("overflow")).toBe("hidden");
    expect(desktopPanel.get("position")).toBe("absolute");
    expect(desktopCopy.get("padding")).toBe("22px 20px");
    expect(desktopCopyText.get("filter")).toBe("blur(8px)");
    expect(desktopCopyText.get("opacity")).toBe("0");
    expect(desktopCopyText.get("transform")).toBe("translateY(-14px)");
    expect(desktopCopyText.get("transition-duration")).toBe("250ms");
    expect(desktopCopyText.get("transition-property")).toBe("filter, opacity, transform");
    expect(desktopExpandedCopyText.get("filter")).toBe("blur(0)");
    expect(desktopExpandedCopyText.get("opacity")).toBe("1");
    expect(desktopExpandedCopyText.get("transition-delay")).toContain("170ms");
    expect(desktopExpandedCopyText.get("transition-delay")).toContain("--capability-copy-delay");
    expect(desktopExpandedCopyText.get("transition-duration")).toBe("320ms");
    expect(desktopExpandedCopyText.get("transform")).toBe("translateY(0)");
    expect(media.get("background")).toBe("transparent");
    expect(media.get("block-size")).toBe("100%");
    expect(media.get("border")).toBe("0");
    expect(media.get("padding")).toBe("20px");
    expect(media.get("min-block-size")).toBe("0");
    expect(media.get("min-inline-size")).toBe("0");
    expect(media.get("grid-template")).toBe("minmax(0, 1fr) / minmax(0, 1fr)");
  });

  it("separates and animates the capability CTA with Taskedin button colors", () => {
    const actions = figmaDeclarations(".home-capability-columns > .home-widget__actions");
    const button = figmaDeclarations(
      ".home-capability-columns > .home-widget__actions--slide-arrow .cms-link--primary"
    );
    const orbit = figmaDeclarations(
      ".home-capability-columns > .home-widget__actions--slide-arrow .cms-link__arrow-orbit"
    );
    const track = figmaDeclarations(
      ".home-capability-columns > .home-widget__actions--slide-arrow .cms-link__arrow-track"
    );
    const rtlTrack = figmaDeclarations(
      '[dir="rtl"] .home-capability-columns > .home-widget__actions--slide-arrow .cms-link__arrow-track'
    );

    expect(actions.get("margin-block-start")).toBe("48px");
    expect(button.get("background")).toBe("var(--color-on-dark)");
    expect(resolveFigmaPaint(button.get("color"))).toBe("#5b2cad");
    expect(button.get("gap")).toBe("12px");
    expect(resolveFigmaPaint(orbit.get("background"))).toBe("#7c3aed");
    expect(orbit.get("overflow")).toBe("hidden");
    expect(track.get("transform")).toBe("translateX(-50%)");
    expect(track.get("transition-duration")).toBe("280ms");
    expect(rtlTrack.get("transform")).toBe("translateX(50%)");
  });

  it("turns compact through expanded capabilities into open sticky scroll-stack cards", () => {
    const selector = declarationsAtMedia(
      "(width < 1200px)",
      ":where(.home-section) .home-capability-selector"
    );
    const card = declarationsAtMedia(
      "(width < 1200px)",
      '.home-capability-columns .home-feature-card, .home-capability-columns .home-feature-card[data-capability-state="expanded"]'
    );
    const panel = declarationsAtMedia(
      "(width < 1200px)",
      '.home-capability-columns .home-feature-card__expanded-panel, .home-capability-columns .home-feature-card[data-capability-state="expanded"] .home-feature-card__expanded-panel'
    );

    expect(selector.get("display")).toBe("block");
    expect(card.get("position")).toBe("sticky");
    expect(card.get("inset-block-start")).toContain("--capability-stack-index");
    expect(card.get("transform")).toContain("--capability-stack-scale");
    expect(panel.get("display")).toBe("grid");
  });

  it("limits the pointer aura to 50% and reserves a directional border-glow layer", () => {
    const card = figmaDeclarations(".home-capability-columns .home-feature-card");
    const aura = figmaDeclarations(".home-capability-columns .home-feature-card::before");
    const border = figmaDeclarations(".home-capability-columns .home-feature-card::after");

    expect(card.get("--capability-aura-max-opacity")).toBe("0.5");
    expect(aura.get("border-radius")).toBe("inherit");
    expect(border.get("background")).toContain("--capability-border-glow-x");
    expect(border.get("background")).toContain("--capability-border-glow-y");
    expect(border.get("opacity")).toBe("var(--capability-border-glow-opacity)");
    expect(border.get("pointer-events")).toBe("none");
  });

  it("mirrors the same two tracks for all three splits only on wide screens", () => {
    const shared = ":is(.home-split-layout, .home-integrations)";
    const stacked = figmaDeclarations(shared);
    const wide = (selector: string) => declarationsAtMedia("(min-width: 840px)", selector);
    expect(stacked.get("grid-template-columns")).toBe("minmax(0, 1fr)");
    expect(stacked.get("gap")).toBe("var(--home-layout-gap)");
    expect(stacked.get("align-items")).toBe("center");
    expect(wide(`.home-section ${shared}`).get("grid-template-columns")).toBe(
      "minmax(0, 0.95fr) minmax(0, 1.05fr)"
    );
    const swapped = '.home-section .home-widget[data-swap-sides="true"] .home-split-layout';
    const orbit = '.home-integrations[data-swap-sides="false"]';
    expect(wide(`${swapped}, .home-section ${orbit}`).get("grid-template-columns")).toBe(
      "minmax(0, 1.05fr) minmax(0, 0.95fr)"
    );
    const mediaFirst = `${swapped}__media, ${orbit} .home-integrations__motion`;
    expect(wide(mediaFirst).get("order")).toBe("-1");
    expect(figmaDeclarations(mediaFirst).has("order")).toBe(false);
    expect(wide(".home-widget[data-swap-sides]").get("min-block-size")).toBe("calc(720px - 128px)");
    const check = figmaDeclarations(".home-benefit-list__check");
    expect(check.get("color")).toBe("var(--color-primary)");
    expect(check.has("filter")).toBe(false);
    const customCheck = figmaDeclarations(".home-benefit-list__check > :not(.checklist-mark)");
    expect(customCheck.get("filter")).toContain("drop-shadow(");
    expect(check.has("background")).toBe(false);
    const line = figmaDeclarations(
      '.home-widget[data-heading-underline="true"] .cms-section-heading h2::after'
    );
    expect(line.get("inline-size")).toBe("56px");
    expect(line.get("background")).toBe("var(--color-primary)");
  });

  it("contains the Leaders composition on the default surface with shared component rhythm", () => {
    const section = figmaDeclarations(
      ".section-shell.home-section.home-section--benefits--editorialFeature"
    );
    const composition = figmaDeclarations(".home-widget[data-swap-sides]");
    const actions = figmaDeclarations(":where(.home-section) .home-widget__actions .cms-link");

    expect(section.get("background")).toBe("var(--color-surface-default)");
    expect(composition.get("align-content")).toBe("center");
    expect(composition.get("display")).toBe("grid");
    expect(composition.get("inline-size")).toBe("100%");
    expect(composition.get("max-inline-size")).toBe("var(--content-max-width)");
    expect(composition.get("margin-inline")).toBe("auto");
    expect(composition.has("min-block-size")).toBe(false);
    expect(actions.get("border-radius")).toBe("var(--radius-control)");
    expect(figmaDeclarations(".home-section").get("--home-layout-gap")).toBe(
      "clamp(32px, 5vw, 70px)"
    );
    expect(figmaDeclarations(".home-section").get("--home-grid-gap")).toBe(
      "clamp(20px, 2vw, 28px)"
    );
  });

  it("lifts and deepens Benefits media on fine-pointer hover without reduced-motion movement", () => {
    const image = figmaDeclarations(".home-decision-media .cms-media img");
    expect(figmaDeclarations(".home-widget[data-swap-sides]").get("--split-media-height")).toBe(
      "571px"
    );
    const panel = figmaDeclarations(
      ".home-decision-media .cms-media, .home-decision-media .empty-media"
    );
    expect(panel.get("max-block-size")).toBe("var(--split-media-height)");
    expect(figmaDeclarations(".home-integrations__map").get("max-inline-size")).toBe(
      "var(--split-media-height)"
    );
    expect(image.get("max-block-size")).toBe("inherit");
    expect(image.get("object-fit")).toBe("contain");
    const media = figmaDeclarations(
      ".home-split-layout__media > :is(.home-decision-media, .home-product-visual)"
    );
    const hoveredMedia = declarationsAtMedia(
      "(hover: hover) and (pointer: fine)",
      ".home-split-layout__media > :is(.home-decision-media, .home-product-visual):hover"
    );
    const reducedMotionMedia = declarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".home-split-layout__media > :is(.home-decision-media, .home-product-visual)"
    );
    const disabledMedia = figmaDeclarations(
      '.site-shell[data-motion-profile="off"] .home-split-layout__media > :is(.home-decision-media, .home-product-visual)'
    );

    expect(resolveFigmaPaint(media.get("filter"))).toBe(
      "drop-shadow(0 14px 24px rgb(48 35 68 / 12%))"
    );
    expect(media.get("transform")).toBe("translateY(0)");
    expect(media.get("transition")).toContain("transform var(--motion-duration, 400ms)");
    expect(resolveFigmaPaint(hoveredMedia.get("filter"))).toBe(
      "drop-shadow(0 24px 38px rgb(48 35 68 / 20%))"
    );
    expect(hoveredMedia.get("transform")).toBe("translateY(-6px)");
    expect(resolveFigmaPaint(reducedMotionMedia.get("filter"))).toBe(
      "drop-shadow(0 14px 24px rgb(48 35 68 / 12%))"
    );
    expect(reducedMotionMedia.get("transform")).toBe("none");
    expect(reducedMotionMedia.get("transition")).toBe("none");
    expect(resolveFigmaPaint(disabledMedia.get("filter"))).toBe(
      "drop-shadow(0 14px 24px rgb(48 35 68 / 12%))"
    );
    expect(disabledMedia.get("transform")).toBe("none");
    expect(disabledMedia.get("transition")).toBe("none");
  });

  it("contains the Integrations orbit on the Leaders surface with adaptive and static-safe motion", () => {
    const section = figmaDeclarations(
      ".section-shell.home-section.home-section--logo_grid--integrationsOrbit"
    );
    const map = figmaDeclarations(".home-integrations__map");
    const node = figmaDeclarations(".home-integrations__node");
    const nodeLabel = figmaDeclarations(".home-integrations__node-label");
    const hub = figmaDeclarations(".home-integrations__hub");
    const hubName = figmaDeclarations(".home-integrations__hub-name");
    const logo = ".home-integrations__hub .cms-media, .home-integrations__hub img";
    const reducedScene = declarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".home-integrations__scene"
    );
    const disabledScene = figmaDeclarations(
      '.site-shell[data-motion-profile="off"] .home-integrations__scene'
    );

    expect(section.get("background")).toBe("var(--color-surface-default)");
    expect(section.get("overflow")).toBe("hidden");
    expect(map.get("aspect-ratio")).toBe("1");
    expect(map.get("direction")).toBe("ltr");
    expect(node.get("left")).toBe("var(--integration-x)");
    expect(node.get("top")).toBe("var(--integration-y)");
    expect(node.get("flex-direction")).toBe("column");
    expect(nodeLabel.get("text-align")).toBe("center");
    expect(nodeLabel.get("white-space")).toBe("normal");
    expect(hub.get("block-size")).toBe("112px");
    expect(hub.get("inline-size")).toBe("112px");
    expect(figmaDeclarations(logo).get("block-size")).toBe("70px");
    expect(declarationsAtMedia("(max-width: 599px)", logo).get("block-size")).toBe("52px");
    expect(hub.get("background")).toBe("transparent");
    expect(hub.get("border")).toBe("0");
    expect(hub.get("box-shadow")).toBe("none");
    expect(hub.get("flex-direction")).toBe("column");
    expect(hubName.get("color")).toBe("var(--color-primary)");
    expect(hubName.get("-webkit-line-clamp")).toBe("2");
    expect(hubName.has("background")).toBe(false);
    expect(figmaDeclarations(".cms-managed-text__highlight", motionRoot).get("color")).toBe(
      "var(--color-secondary)"
    );
    expect(reducedScene.get("transform")).toBe("none");
    expect(disabledScene.get("transform")).toBe("none");
  });

  it("layers static-safe Antigravity and stellar backgrounds behind page content", () => {
    const antigravity = shellDeclarations(".taskedin-antigravity-background");
    const antigravityCanvas = shellDeclarations(".taskedin-antigravity-background canvas");
    const runningAntigravityCanvas = shellDeclarations(
      '.taskedin-antigravity-background[data-antigravity-state="running"] canvas'
    );
    const stellar = shellDeclarations(".taskedin-stellar-background");
    const canvas = shellDeclarations(".taskedin-stellar-background__gravity-field canvas");
    const runningCanvas = shellDeclarations(
      '.taskedin-stellar-background[data-stellar-state="running"] .taskedin-stellar-background__gravity-field canvas'
    );
    const starLayer = shellDeclarations(".taskedin-stellar-background__layer");
    const runningStarLayer = shellDeclarations(
      '.taskedin-stellar-background[data-stellar-state="running"] .taskedin-stellar-background__layer'
    );
    const parallax = shellDeclarations(".taskedin-stellar-background__parallax");
    const footer = shellDeclarations(".shell-footer");
    const footerUpper = shellDeclarations(".shell-footer-upper");
    const footerLayout = shellDeclarations(".shell-footer-layout");
    const footerGroups = shellDeclarations(".shell-footer-groups");
    const footerLower = shellDeclarations(".shell-footer-lower");
    const footerLegal = shellDeclarations(".shell-footer-legal");
    const footerColumnLink = shellDeclarations(
      ".shell-footer-groups .shell-footer-group .cms-link"
    );
    const footerColumnLinkHover = shellDeclarations(
      ".shell-footer-groups .shell-footer-group .cms-link:is(:hover, :focus-visible)"
    );
    const footerColumnLinkRtlHover = shellDeclarations(
      '[dir="rtl"] .shell-footer-groups .shell-footer-group .cms-link:is(:hover, :focus-visible)'
    );
    const compactFooterGroups = shellDeclarationsAtMedia("(width < 600px)", ".shell-footer-groups");
    const mediumFooterGroups = shellDeclarationsAtMedia(
      "(min-width: 600px)",
      ".shell-footer-groups"
    );
    const expandedFooterLayout = shellDeclarationsAtMedia(
      "(min-width: 840px)",
      ".shell-footer-layout"
    );
    const stackedFooterLegal = shellDeclarationsAtMedia("(width < 840px)", ".shell-footer-legal");
    const largeFooterGroups = shellDeclarationsAtMedia(
      "(min-width: 1200px)",
      ".shell-footer-groups"
    );
    const reducedCanvas = shellDeclarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".taskedin-stellar-background__gravity-field canvas"
    );
    const reducedAntigravityCanvas = shellDeclarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".taskedin-antigravity-background canvas"
    );
    const reducedStarLayer = shellDeclarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".taskedin-stellar-background__layer"
    );
    const reducedFooterColumnLink = shellDeclarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".shell-footer-groups .shell-footer-group .cms-link"
    );
    const disabledCanvas = shellDeclarations(
      '.site-shell[data-motion-profile="off"] .taskedin-stellar-background__gravity-field canvas'
    );
    const disabledAntigravityCanvas = shellDeclarations(
      '.site-shell[data-motion-profile="off"] .taskedin-antigravity-background canvas'
    );

    expect(antigravity.get("contain")).toBe("strict");
    expect(antigravity.get("pointer-events")).toBe("none");
    expect(antigravity.get("position")).toBe("absolute");
    expect(antigravity.get("z-index")).toBe("0");
    expect(antigravityCanvas.get("opacity")).toBe("0");
    expect(runningAntigravityCanvas.get("opacity")).toBe("0.92");
    expect(antigravity.get("background-size")).toBe("auto, auto");
    expect(stellar.get("pointer-events")).toBe("none");
    expect(stellar.get("position")).toBe("absolute");
    expect(stellar.get("z-index")).toBe("0");
    expect(canvas.get("opacity")).toBe("0");
    expect(runningCanvas.get("opacity")).toBe("0.92");
    expect(starLayer.get("animation")).toBe(
      "taskedin-stellar-layer-drift var(--stellar-duration) linear infinite"
    );
    expect(starLayer.get("animation-play-state")).toBe("paused");
    expect(runningStarLayer.get("animation-play-state")).toBe("running");
    expect(parallax.get("transform")).toBe("translate3d(1px, 1px, 0)");
    expect(footer.get("isolation")).toBe("isolate");
    expect(footer.get("overflow")).toBe("clip");
    expect(footerUpper.get("background")).toBe("transparent");
    expect(footerUpper.get("padding-block")).toBe("70px 46px");
    expect(footerLayout.get("align-items")).toBe("start");
    expect(footerGroups.get("display")).toBe("grid");
    expect(footerGroups.get("justify-items")).toBe("stretch");
    expect(footerGroups.get("text-align")).toBe("start");
    expect(footerGroups.get("gap")).toBe("32px clamp(20px, 2vw, 32px)");
    expect(footerLower.get("align-items")).toBe("center");
    expect(footerLower.get("display")).toBe("flex");
    expect(footerLower.get("min-block-size")).toBe("64px");
    expect(footerLower.get("padding-block")).toBe("12px");
    expect(footerLegal.get("align-items")).toBe("center");
    expect(footerLegal.get("inline-size")).toBe("100%");
    expect(footerColumnLink.get("transition")).toContain("color 180ms ease");
    expect(footerColumnLink.get("transition")).toContain("transform 180ms ease");
    expect(footerColumnLinkHover.get("color")).toBe("var(--color-text-primary)");
    expect(footerColumnLinkHover.get("transform")).toBe("translateX(4px)");
    expect(footerColumnLinkRtlHover.get("transform")).toBe("translateX(-4px)");
    expect(compactFooterGroups.get("grid-template-columns")).toBe("repeat(2, minmax(0, 1fr))");
    expect(mediumFooterGroups.get("grid-template-columns")).toBe("repeat(2, minmax(0, 1fr))");
    expect(expandedFooterLayout.get("grid-template-columns")).toBe(
      "minmax(260px, 0.9fr) minmax(0, 1.4fr)"
    );
    expect(stackedFooterLegal.get("gap")).toBe("10px 24px");
    expect(largeFooterGroups.get("grid-template-columns")).toBe("repeat(4, minmax(0, 1fr))");
    expect(reducedCanvas.get("display")).toBe("none");
    expect(reducedCanvas.get("transition")).toBe("none");
    expect(reducedAntigravityCanvas.get("display")).toBe("none");
    expect(reducedAntigravityCanvas.get("transition")).toBe("none");
    expect(reducedStarLayer.get("animation")).toBe("none");
    expect(reducedFooterColumnLink.get("transition")).toBe("none");
    for (const direction of ["", '[dir="rtl"] ']) {
      const reducedHover = shellDeclarationsAtMedia(
        "(prefers-reduced-motion: reduce)",
        `${direction}.shell-footer-groups .shell-footer-group .cms-link:is(:hover, :focus-visible)`
      );
      expect(reducedHover.get("transform")).toBe("none");
    }
    expect(
      shellDeclarations(
        '.site-shell[data-motion-profile="off"] .shell-footer .cms-link:is(:hover, :focus-visible)'
      ).get("transform")
    ).toBe("none");
    expect(disabledCanvas.get("display")).toBe("none");
    expect(disabledAntigravityCanvas.get("display")).toBe("none");
  });

  it("shares the Home footer styling even when no Home blocks are loaded", () => {
    const link = shellDeclarations(".shell-footer-group .cms-link");
    const marker = shellDeclarations(".shell-footer-group .cms-link::before");
    const largeFooter = shellDeclarationsAtMedia("(min-width: 1200px)", ".shell-footer");
    const largeUpper = shellDeclarationsAtMedia("(min-width: 1200px)", ".shell-footer-upper");

    expect(shellDeclarations(".shell-footer-brand > p").get("line-height")).toBe("1.55");
    expect(shellDeclarations(".shell-footer-group h2").get("font-size")).toBe("13px");
    expect(link.get("color")).toBe("var(--color-text-muted)");
    expect(link.get("font-size")).toBe("14px");
    expect(link.get("font-weight")).toBe("500");
    expect(link.get("min-block-size")).toBe("40px");
    expect(marker.get("background")).toBe("var(--color-secondary)");
    expect(marker.get("inline-size")).toBe("2px");
    expect(marker.get("block-size")).toBe("14px");
    expect(shellDeclarations(".shell-footer-lower").get("background")).toBe(
      "color-mix(in srgb, var(--color-surface-soft) 86%, transparent)"
    );
    expect(largeFooter.has("block-size")).toBe(false);
    expect(largeFooter.get("min-block-size")).toBe("433px");
    expect(largeUpper.has("block-size")).toBe(false);
    expect(largeUpper.get("min-block-size")).toBe("369px");
    expect(largeUpper.get("padding-block")).toBe("62px 46px");
    expect(shellDeclarations(".shell-footer-lower").has("block-size")).toBe(false);
  });

  it("renders footer store links as equally sized borderless official badges", () => {
    const link = shellDeclarations(".shell-footer-store-links .cms-link");
    const hover = shellDeclarations(
      ".shell-footer-store-links .cms-link:is(:hover, :focus-visible)"
    );
    const image = shellDeclarations(".shell-footer-store-links img");

    expect(link.get("background")).toBe("var(--color-footer-surface)");
    expect(link.get("block-size")).toBe("40px");
    expect(link.get("inline-size")).toBe("120px");
    expect(link.get("border")).toBe("0");
    expect(link.get("border-radius")).toBe("6px");
    expect(link.get("box-shadow")).toBe("none");
    expect(link.get("overflow")).toBe("hidden");
    expect(link.get("padding")).toBe("0");
    expect(hover.get("box-shadow")).toBe("none");
    expect(image.get("block-size")).toBe("40px");
    expect(image.get("border-radius")).toBe("inherit");
    expect(image.get("object-fit")).toBe("contain");
  });

  it("swaps the section surfaces while preserving their interactive effects", () => {
    const section = figmaDeclarations(".home-section.home-section--benefits--mediaSplit");
    const integrations = figmaDeclarations(
      ".section-shell.home-section.home-section--logo_grid--integrationsOrbit"
    );
    const composition = figmaDeclarations(".home-widget[data-swap-sides]");
    const decoration = figmaDeclarations(
      ".section-shell.home-section.home-section--logo_grid--integrationsOrbit .background-decoration__shape:first-child"
    );
    const extraDecorations = figmaDeclarations(
      ".section-shell.home-section.home-section--logo_grid--integrationsOrbit .background-decoration__shape"
    );

    expect(section.get("background")).toBe("var(--color-surface-soft)");
    expect(shellCss).not.toContain('[data-stellar-background="gravity"]');
    expect(
      figmaDeclarations(
        '.home-section > .section-art > [data-stellar-background="gravity"][data-stellar-state="static"]',
        backgroundRoot
      ).get("color")
    ).toContain("var(--color-primary)");
    expect(integrations.get("background")).toBe("var(--color-surface-default)");
    expect(section.get("isolation")).toBe("isolate");
    expect(section.get("overflow")).toBe("clip");
    expect(integrations.get("isolation")).toBe("isolate");
    expect(composition.get("inline-size")).toBe("100%");
    expect(composition.get("max-inline-size")).toBe("var(--content-max-width)");
    expect(composition.get("margin-inline")).toBe("auto");
    expect(resolveFigmaPaint(decoration.get("background"))).toBe("rgb(124 58 237 / 10%)");
    expect(decoration.get("block-size")).toBe("400px");
    expect(decoration.get("inline-size")).toBe("400px");
    expect(decoration.get("filter")).toBe("blur(90px)");
    expect(decoration.get("inset-block-start")).toBe("64px");
    expect(decoration.get("inset-inline-end")).toBe("-136px");
    expect(decoration.get("pointer-events")).toBe("none");
    expect(decoration.get("transform")).toContain("--background-decoration-magnetic-x");
    expect(decoration.get("transform")).toContain("--background-decoration-magnetic-y");
    expect(extraDecorations.get("display")).toBe("none");
  });

  it("keeps the large-window header tracks and controls from overlapping", () => {
    const header = shellDeclarationsAtMedia("(1200px <= width < 1360px)", ".shell-header-row");
    const nav = shellDeclarationsAtMedia("(1200px <= width < 1360px)", ".shell-nav-list");
    expect(header.get("grid-template-columns")).toBe("auto minmax(0, 1fr) auto");
    expect(nav.get("gap")).toBe("0");
  });

  it("keeps Home pricing compact, content-aware, and aligned to the tallest card", () => {
    const billingIndicator = figmaDeclarations(".home-pricing__billing::before");
    const yearlyIndicator = figmaDeclarations(
      '.home-pricing__billing[data-period="yearly"]::before'
    );
    const highlightedCard = figmaDeclarations(
      '.home-pricing__experience .home-pricing__card[data-highlighted="true"]'
    );
    const cardAccent = figmaDeclarations(".home-pricing__card::before");
    const priceWithBillingNote = figmaDeclarations(
      ':where(.home-section) .home-pricing__price[data-has-billing-note="true"]'
    );
    const expandedCard = declarationsAtMedia("(840px <= width < 1200px)", ".home-pricing__card");
    const expandedPrice = declarationsAtMedia(
      "(840px <= width < 1200px)",
      ":where(.home-section) .home-pricing__price"
    );
    const expandedAmount = declarationsAtMedia(
      "(840px <= width < 1200px)",
      ":where(.home-section) .home-pricing__price strong"
    );
    const expandedPeriod = declarationsAtMedia(
      "(840px <= width < 1200px)",
      ":where(.home-section) .home-pricing__price > span:not(.sr-only)"
    );
    const expandedPreviousPrice = declarationsAtMedia(
      "(840px <= width < 1200px)",
      ":where(.home-section) .home-pricing__price del"
    );
    const pricingGrid = figmaDeclarations(".home-pricing__grid");
    const pricingCard = figmaDeclarations(".home-pricing__card");
    const popularLabel = figmaDeclarations(".home-pricing__popular");
    const previousPrice = figmaDeclarations(":where(.home-section) .home-pricing__price del");
    expect(figmaDeclarations(".home-pricing .cms-section-heading").get("max-inline-size")).toBe(
      "940px"
    );
    expect(pricingGrid.get("align-items")).toBe("stretch");
    expect(pricingGrid.get("inline-size")).toBe("100%");
    expect(figmaCss).not.toContain("--home-pricing-card-stable-size");
    expect(pricingCard.get("block-size")).toBe("100%");
    expect(pricingCard.get("min-block-size")).toBeUndefined();
    expect(pricingCard.get("--home-pricing-card-accent-background")).toContain("var(--figma-teal)");
    expect(pricingCard.get("--home-pricing-card-accent-background")).toContain(
      "var(--figma-purple)"
    );
    expect(pricingCard.get("background")).toContain(
      "var(--home-pricing-card-accent-background) top / 100% 4px no-repeat"
    );
    expect(figmaDeclarations(".home-pricing__card > .cms-link").get("margin-block-start")).toBe(
      "auto"
    );
    expect(previousPrice.get("color")).toBe("var(--color-text-muted)");
    expect(previousPrice.get("flex-basis")).toBeUndefined();
    expect(previousPrice.get("font-size")).toBe("0.95rem");
    expect(previousPrice.get("white-space")).toBe("nowrap");
    expect(
      figmaDeclarations(":where(.home-section) .home-pricing__price-pending").get("font-size")
    ).toBe("1rem");
    expect(popularLabel.get("position")).toBe("absolute");
    expect(popularLabel.get("inset-inline")).toBe("0");
    expect(popularLabel.get("inline-size")).toBe("max-content");
    expect(popularLabel.get("margin-inline")).toBe("auto");
    expect(popularLabel.get("transform")).toBe("translateY(-50%)");
    expect(figmaDeclarations(":where(.home-section) .home-pricing__price").get("block-size")).toBe(
      "auto"
    );
    expect(
      figmaDeclarations(":where(.home-section) .home-pricing__price").get("min-block-size")
    ).toBeUndefined();
    expect(priceWithBillingNote.get("min-block-size")).toBeUndefined();
    expect(expandedCard.get("padding-inline")).toBe("20px");
    expect(expandedPrice.get("column-gap")).toBe("4px");
    expect(expandedAmount.get("font-size")).toBe("36px");
    expect(expandedPeriod.get("font-size")).toBe("0.875rem");
    expect(expandedPreviousPrice.get("font-size")).toBe("0.875rem");
    expect(
      figmaDeclarations(":where(.home-section) .home-pricing__price").get("margin-block")
    ).toBe("10px 12px");
    expect(pricingCard.get("row-gap")).toBe("18px");
    expect(figmaDeclarations(".home-pricing__features").get("flex")).toBe("none");
    const featureList = figmaDeclarations(".home-pricing__features > ul");
    expect(featureList.get("align-content")).toBe("start");
    expect(featureList.get("gap")).toBe("13px");
    expect(featureList.get("margin")).toBe("0");
    const modules = postcss.parse(
      readFileSync(new URL("../../styles/home-plan-modules.css", import.meta.url), "utf8")
    );
    expect(
      figmaDeclarations(".home-pricing__card > .home-pricing__modules", modules).get("margin-block")
    ).toBe("auto 10px");
    const moduleRow = figmaDeclarations(".home-pricing__modules > div", modules);
    expect(moduleRow.get("inline-size")).toBe("100%");
    expect(moduleRow.get("flex-wrap")).toBe("wrap");
    expect(moduleRow.get("justify-content")).toBe("flex-start");
    modules.walkRules(".home-pricing__modules > div", (rule) => {
      expect(rule.toString()).not.toMatch(/max-(inline-size|width):/);
    });
    expect(figmaDeclarations(".home-pricing__billing button").get("min-block-size")).toBe("40px");
    expect(billingIndicator.get("border-radius")).toBe("var(--radius-control)");
    expect(billingIndicator.get("transition")).toContain("inset-inline-start 320ms");
    expect(yearlyIndicator.get("inset-inline-start")).toBe("calc(50% + 1px)");
    expect(cardAccent.size).toBe(0);
    expect(highlightedCard.get("--home-pricing-card-accent-background")).toBe(
      "linear-gradient(var(--figma-teal), var(--figma-teal))"
    );
    expect(
      figmaDeclarations(".home-pricing > .home-widget__actions").get("margin-block-start")
    ).toBe("28px");
    expect(figmaDeclarations(".home-pricing > .home-pricing__note").get("margin-block")).toBe(
      "12px 0"
    );
  });

  it("uses the global secondary token without a background for every managed highlight", () => {
    const highlightColorOverrides: string[] = [];
    const homeHeadingHighlight = figmaDeclarations(
      ".home-section .cms-section-heading h2 .cms-managed-text__highlight"
    );
    figmaRoot.walkRules((rule) => {
      if (!rule.selector.includes(".cms-managed-text__highlight")) return;
      rule.walkDecls("color", (declaration) => {
        highlightColorOverrides.push(declaration.value);
      });
    });

    expect(colorSchemeDeclarations(":root").get("--color-secondary")).toBe(
      "var(--public-theme-light-secondary, #6ebbb9)"
    );
    expect(motionDeclarations(".cms-managed-text__highlight").get("color")).toBe(
      "var(--color-secondary)"
    );
    expect(homeHeadingHighlight.has("background-color")).toBe(false);
    expect(homeHeadingHighlight.get("box-decoration-break")).toBe("clone");
    expect(tokenDeclarations(":root").has("--color-secondary-ink")).toBe(false);
    expect(figmaCss).not.toContain("--managed-highlight-color");
    expect(highlightColorOverrides).toEqual([]);
  });

  it("uses one responsive Material 3 contract for every Home section title", () => {
    const section = figmaDeclarations(".home-section");
    const title = figmaDeclarations(".home-section .cms-section-heading h2");
    const rtl = figmaDeclarations('[dir="rtl"] .home-section');

    expect(section.get("--home-section-title-size")).toBe("26px");
    expect(section.get("--home-section-title-line-height")).toBe("1.25");
    expect(section.get("--home-section-title-size-cap")).toBe("36px");
    expect(rtl.get("--home-section-title-line-height")).toBe("1.5");
    expect(title.get("font-size")).toBe(
      "min(var(--home-section-title-size), var(--home-section-title-size-cap, 999px))"
    );
    expect(title.get("inline-size")).toBe("100%");
    expect(title.get("line-height")).toBe("var(--home-section-title-line-height)");
    expect(title.get("max-inline-size")).toBe("none");
    expect(title.get("overflow-wrap")).toBe("anywhere");
    expect(title.get("text-wrap")).toBe("balance");
    expect(title.get("white-space")).toBe("pre-line");
    expect(title.get("letter-spacing")).toBeUndefined();

    for (const [query, size, lineHeight] of [
      ["(600px <= width < 840px)", "30px", "1.22"],
      ["(840px <= width < 1200px)", "32px", "1.2"],
      ["(1200px <= width < 1600px)", "34px", "1.18"],
      ["(width >= 1600px)", "36px", "1.18"]
    ] as const) {
      const responsive = declarationsAtMedia(query, ".home-section");
      expect(responsive.get("--home-section-title-size")).toBe(size);
      if (lineHeight) {
        expect(responsive.get("--home-section-title-line-height")).toBe(lineHeight);
      }
      expect(
        declarationsAtMedia(query, '[dir="rtl"] .home-section').get(
          "--home-section-title-line-height"
        )
      ).toBe("1.5");
    }
  });

  it("keeps intentional section title sizes as caps and increases the feature eyebrow gap", () => {
    expect(
      figmaDeclarations(".home-showcase-rail .cms-section-heading__eyebrow").get("margin-block-end")
    ).toBe("16px");

    for (const [selector, cap] of [
      [".home-showcase-rail", "36px"],
      [".home-capability-columns", "36px"],
      [".home-mobile-showcase", "34px"],
      [".home-company-profile", "22px"],
      [".home-faq", "36px"],
      [".home-store-download", "36px"],
      [".home-cta", "36px"]
    ]) {
      expect(figmaDeclarations(selector).get("--home-section-title-size-cap")).toBe(cap);
      expect(
        figmaDeclarations(`${selector} .cms-section-heading h2`).get("font-size")
      ).toBeUndefined();
      expect(
        figmaDeclarations(`${selector} .cms-section-heading h2`).get("max-inline-size")
      ).toBeUndefined();
    }

    expect(
      declarationsAtMedia("(width < 840px)", ".home-section .cms-section-heading h2").get(
        "font-size"
      )
    ).toBeUndefined();
    expect(
      declarationsAtMedia("(width < 600px)", ".home-mobile-showcase .cms-section-heading h2").get(
        "font-size"
      )
    ).toBeUndefined();
    expect(
      declarationsAtMedia("(width < 600px)", ".home-cta .cms-section-heading h2").get("font-size")
    ).toBeUndefined();
  });

  it("keeps the showcase rail full-bleed at its logical end with magnetic responsive cards", () => {
    const rail = figmaDeclarations(".home-showcase-rail .home-card-rail");
    const card = figmaDeclarations(".home-showcase-rail .home-card");
    const cardLink = figmaDeclarations(".home-showcase-rail .home-card--link");
    const badgeIcon = figmaDeclarations(".home-showcase-rail .home-card__badge-icon");
    const footer = figmaDeclarations(".home-showcase-rail .home-carousel__footer");
    const glow = figmaDeclarations(
      ".home-showcase-rail .home-card::after, .home-use-cases-rail .home-feature-card::after"
    );
    const controls = figmaDeclarations(":where(.home-section) .home-carousel__controls");
    const control = figmaDeclarations(":where(.home-section) .home-carousel__control");

    expect(rail.get("grid-auto-flow")).toBe("column");
    expect(rail.get("grid-template-columns")).toBe("none");
    expect(rail.get("overflow-x")).toBe("auto");
    expect(rail.get("scroll-snap-type")).toBe("inline mandatory");
    expect(rail.get("scrollbar-width")).toBe("none");
    expect(rail.get("cursor")).toBe("grab");
    expect(rail.get("padding-inline-end")).toContain("--showcase-gutter-extra");
    expect(rail.get("margin-inline-start")).toContain("--showcase-gutter-extra");
    expect(rail.get("padding-block")).toBe("32px 44px");
    expect(rail.get("padding-inline-start")).toBe("var(--carousel-alignment-inset)");
    expect(rail.get("scroll-padding-inline-start")).toBe(rail.get("padding-inline-start"));
    expect(rail.get("margin-inline-end")).toBe("calc(50% - 50cqi)");
    expect(rail.get("margin-inline-start")).toContain("var(--layout-gutter)");
    expect(rail.get("margin-inline-start")).toContain("- var(--carousel-alignment-inset)");
    expect(cardLink.get("text-decoration")).toBe("none");
    expect(cardLink.get("color")).toBe("inherit");
    expect(card.get("min-block-size")).toBe("356px");
    expect(rail.get("grid-auto-columns")).toContain("clamp(184px");
    expect(figmaDeclarations(".home-showcase-rail .home-card__media").get("padding")).toBe(
      "0 18px 14px"
    );
    expect(card.get("overflow")).toBe("hidden");
    expect(glow.get("background")).toContain("--carousel-card-glow-x");
    expect(glow.get("mask-composite")).toBe("exclude");
    expect(glow.get("pointer-events")).toBe("none");
    expect(controls.get("backdrop-filter")).toBe("none");
    expect(controls.get("background")).toBe("transparent");
    expect(controls.get("box-shadow")).toBe("none");
    expect(control.get("background")).toBe("transparent");
    expect(control.get("box-shadow")).toBe("none");
    expect(control.get("min-block-size")).toBe("44px");
    expect(control.get("min-inline-size")).toBe("44px");
    expect(badgeIcon.get("inline-size")).toBe("18px");
    expect(figmaDeclarations(".home-showcase-rail .home-card__badge::before").get("content")).toBe(
      "none"
    );
    expect(footer.get("padding-inline")).toBe("0");
    expect(
      declarationsAtMedia("(width < 600px)", ".home-showcase-rail .home-carousel__footer").get(
        "grid-template-columns"
      )
    ).toBe("1fr");
    expect(
      declarationsAtMedia("(600px <= width < 840px)", ".home-showcase-rail .home-card-rail").get(
        "grid-auto-columns"
      )
    ).toBe("clamp(224px, 35vw, 268px)");
    expect(
      declarationsAtMedia("(840px <= width < 1200px)", ".home-showcase-rail .home-card-rail").get(
        "grid-auto-columns"
      )
    ).toBe("clamp(244px, 25vw, 280px)");
    expect(
      declarationsAtMedia("(min-width: 1200px)", ".home-showcase-rail .home-card-rail").get(
        "overflow-x"
      )
    ).toBe("auto");
    expect(
      declarationsAtMedia("(min-width: 1600px)", ".home-showcase-rail .home-card-rail").get(
        "grid-auto-columns"
      )
    ).toBe("clamp(288px, 17vw, 296px)");
    expect(
      declarationsAtMedia("(max-width: 599px)", ".home-showcase-rail").get(
        "--home-section-title-size"
      )
    ).toBeUndefined();
    expect(
      declarationsAtMedia("(width < 600px)", ".home-showcase-rail .home-card__badge").get(
        "font-size"
      )
    ).toBe("13px");
    expect(
      declarationsAtMedia("(width < 600px)", ".home-showcase-rail .home-card__body").get(
        "--compact-copy"
      )
    ).toBe("0.875rem");
    expect(
      new Set(
        Array.from({ length: 8 }, (_, index) =>
          figmaDeclarations(`.home-showcase-rail .home-card[data-card-index="${index}"]`).get(
            "background"
          )
        )
      ).size
    ).toBe(8);
  });

  it("styles Use Cases as a full-bleed centered carousel with the approved card and footer anatomy", () => {
    const section = figmaDeclarations(
      ".home-section.home-section--feature_listing--useCasesSlider"
    );
    const container = figmaDeclarations(
      ".home-section.home-section--feature_listing--useCasesSlider .section-shell__container"
    );
    const widget = figmaDeclarations(".home-use-cases-rail");
    const rail = figmaDeclarations(".home-use-cases-rail .home-feature-list");
    const carousel = figmaDeclarations(".home-use-cases-rail .home-carousel");
    const slide = figmaDeclarations(
      '.home-use-cases-rail .home-carousel[data-carousel-variant="motion"] .home-carousel__slide'
    );
    const card = figmaDeclarations(".home-use-cases-rail .home-feature-card");
    const active = figmaDeclarations(
      '.home-use-cases-rail .home-carousel[data-carousel-variant="motion"] .home-carousel__slide[data-carousel-active="true"]'
    );
    const footer = figmaDeclarations(".home-use-cases-rail .home-carousel__footer");
    const footerAction = figmaDeclarations(
      ".home-use-cases-rail .home-carousel__footer-action .cms-link"
    );
    const cardCopy = figmaDeclarations(".home-use-cases-rail .home-feature-card__copy");
    const cardLabel = figmaDeclarations(
      ".home-use-cases-rail .home-feature-card .home-feature-card__label"
    );
    const cardTitle = figmaDeclarations(
      ".home-use-cases-rail .home-feature-card h3, .home-use-cases-rail .home-feature-card h3 .cms-link"
    );
    const cardParagraph = figmaDeclarations(".home-use-cases-rail .home-feature-card p");
    const cardAction = figmaDeclarations(".home-use-cases-rail .home-feature-card__action");
    const cardActionLink = figmaDeclarations(
      ".home-use-cases-rail .home-feature-card__action .cms-link"
    );
    const expandedPanel = figmaDeclarations(
      ".home-use-cases-rail .home-feature-card__expanded-panel"
    );
    const cardMedia = figmaDeclarations(".home-use-cases-rail .home-feature-card__media");
    const cardImage = figmaDeclarations(
      ".home-use-cases-rail .home-feature-card__media .cms-media img"
    );
    const activeCard = figmaDeclarations(
      '.home-use-cases-rail .home-carousel[data-carousel-variant="motion"] .home-carousel__slide[data-carousel-active="true"] .home-feature-card'
    );
    const compactCard = declarationsAtMedia(
      "(max-width: 599px)",
      ".home-use-cases-rail .home-feature-card"
    );
    const compactPanel = declarationsAtMedia(
      "(max-width: 599px)",
      ".home-use-cases-rail .home-feature-card__expanded-panel"
    );
    const compactCopy = declarationsAtMedia(
      "(max-width: 599px)",
      ".home-use-cases-rail .home-feature-card__copy"
    );
    const compactMedia = declarationsAtMedia(
      "(max-width: 599px)",
      ".home-use-cases-rail .home-feature-card__media"
    );

    expect(section.get("background")).toBe("var(--color-surface-soft)");
    expect(container.get("padding-inline")).toBe("0");
    expect(widget.get("max-inline-size")).toBe("none");
    expect(widget.get("gap")).toBe("16px");
    expect(carousel.get("overflow")).toBe("visible");
    expect(rail.get("inline-size")).toBe("100%");
    expect(rail.get("padding-block")).toBe("32px 42px");
    expect(rail.get("scroll-snap-type")).toBe("inline mandatory");
    expect(rail.get("touch-action")).toBe("pan-x pan-y pinch-zoom");
    expect(slide.get("scroll-snap-align")).toBe("center");
    expect(slide.get("--use-case-card-scale")).toBe("0.96");
    expect(slide.get("padding-block")).toBe("8px");
    expect(card.get("transform")).toContain("--use-case-card-scale");
    expect(card.get("border-radius")).toBe("var(--radius-control)");
    expect(resolveFigmaPaint(card.get("box-shadow"))).toBe("0 12px 28px rgb(38 30 46 / 10%)");
    expect(card.get("block-size")).toBe("480px");
    expect(card.get("min-block-size")).toBe("480px");
    expect(active.get("--use-case-card-scale")).toBe("1.06");
    expect(expandedPanel.get("grid-template-rows")).toBe("260px 220px");
    expect(cardCopy.get("block-size")).toBe("260px");
    expect(cardCopy.get("display")).toBe("flex");
    expect(cardCopy.get("flex-direction")).toBe("column");
    expect(cardCopy.get("gap")).toBe("6px");
    expect(cardLabel.get("font-size")).toBe("12px");
    expect(cardLabel.get("justify-self")).toBe("start");
    expect(cardLabel.get("margin")).toBe("0");
    expect(cardTitle.get("margin")).toBe("0");
    expect(cardParagraph.get("margin")).toBe("0");
    expect(cardAction.get("align-self")).toBe("flex-start");
    expect(cardAction.get("margin-block-start")).toBe("auto");
    expect(cardActionLink.get("color")).toBe("var(--color-on-dark)");
    expect(cardMedia.get("block-size")).toBe("220px");
    expect(cardMedia.get("padding")).toBe("0");
    expect(cardImage.get("object-fit")).toBe("cover");
    expect(resolveFigmaPaint(activeCard.get("box-shadow"))).toBe("0 14px 30px rgb(38 30 46 / 14%)");
    expect(compactCard.get("block-size")).toBe("auto");
    expect(compactCard.get("min-block-size")).toBe("0");
    expect(compactPanel.get("block-size")).toBe("auto");
    expect(compactPanel.get("grid-template-rows")).toBe(
      "minmax(260px, auto) clamp(180px, 56.41vw, 220px)"
    );
    expect(compactCopy.get("block-size")).toBe("auto");
    expect(compactCopy.get("min-block-size")).toBe("260px");
    expect(compactMedia.get("block-size")).toBe("clamp(180px, 56.41vw, 220px)");
    const accents = Array.from({ length: 6 }, (_, index) =>
      figmaDeclarations(
        `.home-use-cases-rail .home-carousel__slide[data-carousel-index="${index}"] .home-feature-card`
      ).get("--feature-card-accent")
    );
    expect(accents.every((accent) => accent && contrastAgainstWhite(accent) >= 4.5)).toBe(true);
    expect(
      new Set(
        Array.from({ length: 6 }, (_, index) =>
          figmaDeclarations(
            `.home-use-cases-rail .home-carousel__slide[data-carousel-index="${index}"] .home-feature-card`
          ).get("--use-case-card-gradient")
        )
      ).size
    ).toBe(6);
    expect(footer.get("grid-template-columns")).toBe("minmax(0, 1fr) auto minmax(0, 1fr)");
    expect(footer.get("margin-block-start")).toBe("0");
    expect(footerAction.get("min-inline-size")).toBe("174px");
  });

  it("implements the V2 feature wheel across all Material window classes", () => {
    const section = figmaDeclarations(".home-section.home-section--cards_grid--featuresWheelV2");
    const widget = figmaDeclarations(".home-features-wheel-v2");
    const compactStack = figmaDeclarations(".features-wheel-compact-stack");
    const compactItem = figmaDeclarations(".features-wheel-compact-stack__item");
    const compact = {
      body: declarationsAtMedia("(width < 600px)", ".features-wheel-layout__body"),
      card: declarationsAtMedia(
        "(width < 600px)",
        ".features-wheel-compact-stack__item .features-wheel-card"
      ),
      description: declarationsAtMedia(
        "(width < 600px)",
        ".features-wheel-compact-stack__item .features-wheel-card__description"
      ),
      item: declarationsAtMedia("(width < 600px)", ".features-wheel-compact-stack__item"),
      headingGap: declarationsAtMedia(
        "(width < 600px)",
        ".features-wheel-layout__heading + .features-wheel-compact-stack"
      ),
      media: declarationsAtMedia(
        "(width < 600px)",
        ".features-wheel-compact-stack__item .features-wheel-card__visual"
      ),
      stack: declarationsAtMedia("(width < 600px)", ".features-wheel-compact-stack")
    };
    const medium = {
      body: declarationsAtMedia("(600px <= width < 840px)", ".features-wheel-layout__body"),
      card: declarationsAtMedia(
        "(600px <= width < 840px)",
        ".features-wheel-compact-stack__item .features-wheel-card"
      ),
      item: declarationsAtMedia("(600px <= width < 840px)", ".features-wheel-compact-stack__item"),
      stack: declarationsAtMedia("(600px <= width < 840px)", ".features-wheel-compact-stack")
    };
    const expanded = {
      body: declarationsAtMedia(
        "(min-width: 840px) and (max-width: 1199px)",
        ".features-wheel-layout__body"
      ),
      option: declarationsAtMedia(
        "(min-width: 840px) and (max-width: 1199px)",
        ".features-wheel-layout--immersive .features-option-wheel__option"
      ),
      panel: declarationsAtMedia(
        "(min-width: 840px) and (max-width: 1199px)",
        ".features-wheel-layout--immersive .features-wheel-panel"
      ),
      stack: declarationsAtMedia(
        "(min-width: 840px) and (max-width: 1199px)",
        ".features-wheel-compact-stack"
      )
    };
    const largePanel = declarationsAtMedia(
      "(min-width: 1200px) and (max-width: 1599px)",
      ".features-wheel-layout--immersive .features-wheel-panel"
    );
    const extraLargePanel = declarationsAtMedia(
      "(min-width: 1600px)",
      ".features-wheel-layout--immersive .features-wheel-panel"
    );
    const reducedItem = declarationsAtMedia(
      "(prefers-reduced-motion: reduce)",
      ".features-wheel-compact-stack__item"
    );
    const motionOffItem = figmaDeclarations(
      '.site-shell[data-motion-profile="off"] .features-wheel-compact-stack__item'
    );

    expect(figmaCss).not.toMatch(/features-wheel-v3|featuresWheelV3/);
    expect(section.get("--section-native-art")).toContain("82% 82%");
    expect(section.get("--features-wheel-v2-background")).toContain("var(--section-native-art)");
    expect(section.get("background")).toBe("var(--features-wheel-v2-background)");
    expect(widget.get("max-inline-size")).toBe(
      "calc(var(--content-max-width) + (var(--layout-gutter) * 2))"
    );
    expect(compactStack.get("display")).toBe("none");
    expect(compactItem.get("filter")).toBe("none");
    expect(compactItem.get("transform")).toContain("--features-wheel-stack-lift");
    expect(compactItem.get("transition")).toBe("none");
    expect(figmaDeclarations(".features-option-wheel__option").get("filter")).toBe("none");
    expect(figmaDeclarations(".features-wheel-panel").get("will-change")).toBe(
      "opacity, transform"
    );

    expect(compact.stack.get("display")).toBe("grid");
    expect(compact.stack.get("padding-block")).toBe("8px clamp(80px, 12svh, 124px)");
    expect(compact.headingGap.get("margin-block-start")).toBe("clamp(12px, 4vw, 18px)");
    expect(compact.body.get("display")).toBe("none");
    expect(compact.item.get("min-block-size")).toBe("clamp(400px, 118vw, 460px)");
    expect(compactStack.get("grid-auto-rows")).toBe("1fr");
    expect(compactStack.get("gap")).toBe("clamp(72px, 12svh, 108px)");
    expect(compactItem.get("top")).not.toContain("--features-wheel-stack-index");
    expect(compactItem.get("top")).toContain("--features-wheel-card-height");
    const backing = figmaDeclarations(".features-wheel-compact-stack__item .features-wheel-card");
    expect(backing.get("background")).toContain("var(--color-surface)");
    expect(backing.get("overflow")).toBe("clip");
    expect(compact.card.get("grid-template-rows")).toBe("auto clamp(170px, 52vw, 220px)");
    expect(compact.media.get("block-size")).toBe("clamp(170px, 52vw, 220px)");
    expect(compact.description.has("-webkit-line-clamp")).toBe(false);

    expect(medium.stack.get("display")).toBe("grid");
    expect(medium.stack.get("padding-block")).toBe("8px clamp(80px, 12svh, 124px)");
    expect(medium.body.get("display")).toBe("none");
    expect(medium.item.get("min-block-size")).toBe("400px");
    expect(medium.card.get("grid-template-columns")).toBe(
      "minmax(0, 1.05fr) minmax(200px, 0.95fr)"
    );

    expect(expanded.stack.get("display")).toBe("none");
    expect(expanded.body.get("display")).toBe("grid");
    expect(expanded.panel.get("block-size")).toBe("min(480px, calc(100% - 32px))");
    expect(expanded.panel.get("inline-size")).toBe("min(calc(100% - 20px), 620px)");
    expect(expanded.option.get("font-size")).toBe("clamp(1.05rem, 1.8vw, 1.4rem)");
    expect(largePanel.get("block-size")).toBe("min(520px, calc(100% - 38px))");
    expect(largePanel.get("inline-size")).toBe("min(calc(100% - 24px), 700px)");
    expect(extraLargePanel.get("block-size")).toBe("min(560px, calc(100% - 48px))");
    expect(extraLargePanel.get("inline-size")).toBe("min(100%, 760px)");

    for (const fallback of [reducedItem, motionOffItem]) {
      expect(fallback.get("filter")).toBe("none");
      expect(fallback.get("position")).toBe("relative");
      expect(fallback.get("transform")).toBe("none");
      expect(fallback.get("transition")).toBe("none");
    }
    expect(figmaCss).toContain("@keyframes features-wheel-v2-panel-reveal");
    expect(figmaCss).toContain("@keyframes features-wheel-v2-copy-reveal");
    expect(figmaCss).toContain("@keyframes features-wheel-v2-media-reveal");
  });

  it("uses exactly 64px block padding for every non-Hero Home section", () => {
    const selectors = [
      ".home-section.home-section--cards_grid--showcaseSlider",
      ".home-section.home-section--logo_grid--integrationsOrbit",
      ".home-section.home-section--benefits--mediaSplit",
      ".home-section.home-section--benefits--editorialFeature",
      ".home-section.home-section--feature_listing--capabilityColumns",
      ".home-section.home-section--feature_listing--useCasesSlider",
      ".home-section.home-section--pricing_teaser--default",
      ".home-section.home-section--cards_grid--solutionTabs",
      ".home-section.home-section--app_store_links--mobileShowcase",
      ".home-section.home-section--logo_grid--default",
      ".home-section.home-section--cards_grid--testimonialCarousel",
      ".home-section.home-section--blog_listing--default",
      ".home-section.home-section--company_profile_download--default",
      ".home-section.home-section--faq_accordion--default",
      ".home-section.home-section--app_store_links--storeDownload",
      ".home-section.home-section--cta_banner--default"
    ];

    for (const selector of selectors) {
      const section = declarationsAtMedia("(min-width: 1200px)", selector);
      expect(section.get("padding-block"), selector).toBeUndefined();
    }

    expect(
      declarationsAtMedia(
        "(min-width: 1200px)",
        ".home-section:not(.home-section--hero--homeHeroV2)"
      ).get("min-block-size")
    ).toBe("0");
    expect(
      figmaDeclarations(".home-section:not(.home-section--hero--homeHeroV2)").get("padding-block")
    ).toBe("64px");
    expect(
      figmaDeclarations(".home-section.home-section--hero--homeHeroV2").get("padding-block")
    ).toBe("0");
    expect(
      figmaDeclarations(
        ".section-shell.home-section.home-section--cards_grid--featuresWheelV2"
      ).get("padding-block")
    ).toBe("0");

    expect(
      declarationsAtMedia("(min-width: 1200px)", 'html[lang="en"] .home-section').get("block-size")
    ).toBe("auto");
  });

  it("overlays enhanced solution panels without hiding the no-JavaScript baseline", () => {
    expect(
      figmaDeclarations('.home-tabs[data-tabs-enhanced="true"] .home-tabs__panels').get("display")
    ).toBe("grid");
    expect(
      figmaDeclarations('.home-tabs[data-tabs-enhanced="true"] .home-tabs__panel').get("grid-area")
    ).toBe("1 / 1");
    const inactive = figmaDeclarations(
      '.home-tabs[data-tabs-enhanced="true"] .home-tabs__panel[data-tab-panel-state="inactive"]'
    );
    expect(inactive.get("visibility")).toBe("hidden");
    expect(inactive.get("display")).toBeUndefined();
    expect(figmaDeclarations(".home-tabs__panels").get("display")).toBeUndefined();
  });

  it("matches the five Figma solution palettes and tone-linked section orbs", () => {
    expect(
      figmaDeclarations(".section-shell.home-section--cards_grid--solutionTabs").get("background")
    ).toBe("var(--color-section)");
    expect(figmaDeclarations(".home-solution-panel").get("--solution-accent")).toBe(
      "var(--color-secondary)"
    );
    expect(figmaDeclarations(".home-solution-panel").get("--solution-soft")).toBe("#dcedef");
    expect(figmaDeclarations(".home-solution-panel").get("--solution-action")).toContain(
      "var(--solution-accent)"
    );
    expect(figmaCss).toContain(
      "--solution-action: oklch(from var(--solution-accent) min(l, 0.5) c h)"
    );
    for (const tone of ["teal", "purple", "blue", "rose", "green"]) {
      expect(
        figmaDeclarations(`.home-solution-panel[data-solution-tone="${tone}"]`).has(
          "--solution-action"
        )
      ).toBe(false);
    }

    for (const [tone, accent, soft] of [
      ["purple", "#7c3aed", "#dfd4f9"],
      ["blue", "#0284c8", "#c6e2f2"],
      ["rose", "#7b1c2d", "#dfced3"],
      ["green", "#15803d", "#caded4"]
    ]) {
      const palette = figmaDeclarations(`.home-solution-panel[data-solution-tone="${tone}"]`);
      expect(palette.get("--solution-accent"), tone).toBe(accent);
      expect(palette.get("--solution-soft"), tone).toBe(soft);
    }

    const orbs = figmaDeclarations(".home-tabs::before, .home-tabs::after");
    expect(orbs.get("mask")).toContain("taskedin-solution-blur-orb.svg");
    expect(orbs.get("background")).toBe("var(--solution-section-orb)");
    expect(solutionOrbSvg).toContain('id="bg-blur-orb-new-1"');
  });

  it("gives the selected solution tab a tone-aware visual state and one-row small-screen rail", () => {
    const tabs = figmaDeclarations(".home-tabs");
    expect(tabs.get("--solution-tab-accent")).toBe("var(--solution-section-orb)");

    const selected = figmaDeclarations('.home-tabs__tab[aria-selected="true"]');
    expect(selected.get("background")).toContain("var(--solution-tab-accent)");
    expect(selected.get("background")).toContain("var(--color-surface)");
    expect(selected.get("border-color")).toContain("var(--solution-tab-accent)");
    expect(selected.get("box-shadow")).toContain("var(--solution-tab-accent)");
    expect(selected.get("font-weight")).toBe("700");

    const selectedFocus = figmaDeclarations('.home-tabs__tab[aria-selected="true"]:focus-visible');
    expect(selectedFocus.get("outline")).toContain("var(--solution-tab-accent)");

    const darkSelected = figmaDeclarations(
      'html[data-public-color-scheme="dark"] .home-tabs__tab[aria-selected="true"]'
    );
    expect(darkSelected.get("background")).toContain("var(--color-surface-elevated)");
    expect(darkSelected.get("border-color")).toContain("var(--solution-tab-accent)");

    const systemDarkSelected = declarationsAtMedia(
      "(prefers-color-scheme: dark)",
      'html[data-public-color-scheme="system"] .home-tabs__tab[aria-selected="true"]'
    );
    expect(systemDarkSelected.get("background")).toContain("var(--color-surface-elevated)");

    const smallList = declarationsAtMedia("(width < 840px)", ".home-tabs__list");
    expect(smallList.get("flex-wrap")).toBe("nowrap");
    expect(smallList.get("justify-content")).toBe("flex-start");
    expect(smallList.get("scroll-snap-type")).toBe("inline proximity");
    expect(smallList.get("overscroll-behavior-inline")).toBe("contain");

    const smallTab = declarationsAtMedia("(width < 840px)", ".home-tabs__tab");
    expect(smallTab.get("flex")).toBe("0 0 auto");
    expect(smallTab.get("scroll-snap-align")).toBe("center");
  });

  it("fades solution tab panels while preserving directional media-slide motion", () => {
    const indicator = figmaDeclarations(".home-tabs__indicator");
    expect(indicator.get("transform")).toContain("--solution-tab-indicator-x");
    expect(indicator.get("transition")).toContain("transform var(--solution-tabs-duration, 300ms)");

    const incoming = figmaDeclarations(
      '.home-tabs[data-tab-transition="running"] .home-tabs__panel[data-tab-panel-state="active"]'
    );
    const outgoing = figmaDeclarations(
      '.home-tabs[data-tab-transition="running"] .home-tabs__panel[data-tab-panel-state="outgoing"]'
    );
    expect(incoming.get("animation-name")).toBe("solution-tab-fade-in");
    expect(outgoing.get("animation-name")).toBe("solution-tab-fade-out");
    expect(figmaCss).toContain("@keyframes solution-tab-fade-in");
    expect(figmaCss).toContain("@keyframes solution-tab-fade-out");
    expect(figmaCss).not.toContain("data-tab-motion=");

    expect(figmaCss).toContain("solution-slide-enter-from-right");
    expect(figmaCss).toContain("solution-slide-enter-from-left");
    expect(figmaCss).toContain('data-slide-motion="next"');
    expect(figmaCss).toContain('data-slide-motion="previous"');
    expect(figmaCss).toContain('data-slide-transition="running"');

    const slide = figmaDeclarations(".home-solution-slider__slide");
    expect(slide.get("align-items")).toBe("center");
    expect(slide.get("padding")).toBe("clamp(24px, 3vw, 46px)");
    const media = figmaDeclarations(".home-solution-slider__media .cms-media img");
    expect(media.get("object-position")).toBe("center");
    expect(media.get("transform")).toBe("none");

    const action = figmaDeclarations(".home-solution-panel__copy > .cms-link");
    expect(action.get("align-self")).toBe("flex-start");
    expect(action.get("background")).toBe("var(--solution-action)");
    expect(action.get("border-color")).toBe("var(--solution-action)");
    expect(action.get("color")).toBe("var(--color-on-dark)");
  });

  it("uses one CMS-managed wide content limit for the header and contained sections", () => {
    const sharedLimit = "calc(var(--content-max-width) + (var(--layout-gutter) * 2))";

    expect(tokensCss).toMatch(/--content-max-width:\s*1440px/);
    expect(shellCss).toMatch(
      new RegExp(
        String.raw`\.shell-container\s*\{[^}]*max-inline-size:\s*${sharedLimit.replace(/[()*+]/g, "\\$&")}`,
        "s"
      )
    );
    expect(shellCss).toMatch(
      new RegExp(
        String.raw`\.shell-header-container\s*\{[^}]*max-inline-size:\s*${sharedLimit.replace(/[()*+]/g, "\\$&")}`,
        "s"
      )
    );
    const headerGutters = new Set<string>();
    shellRoot.walkRules((rule) => {
      if (rule.selector !== ".shell-header-container") return;
      rule.walkDecls("padding-inline", (declaration) => {
        headerGutters.add(declaration.value);
      });
    });
    expect([...headerGutters]).toEqual(["var(--layout-gutter)"]);
    expect(primitivesCss).toContain(`max-inline-size: ${sharedLimit};`);
    expect(layoutCss).toContain(`inline-size: min(100%, ${sharedLimit});`);
    expect(css).not.toContain("max-inline-size: 1320px");
    expect(figmaDeclarations(".home-capability-columns").get("max-inline-size")).toBe(
      "var(--content-max-width)"
    );
    expect(figmaDeclarations(".home-company-profile__content").get("max-inline-size")).toBe(
      "var(--content-max-width)"
    );
  });

  it("keeps the company-profile download card aligned, branded, and compact-safe", () => {
    const card = figmaDeclarations(".home-company-profile__content");
    const mark = figmaDeclarations(".home-company-profile__brand-mark");
    const action = figmaDeclarations(".home-company-profile__actions");
    const copy = figmaDeclarations(".home-company-profile .cms-section-heading");
    const compactCard = declarationsAtMedia("(width < 600px)", ".home-company-profile__content");
    const compactCopy = declarationsAtMedia(
      "(width < 600px)",
      ".home-company-profile .cms-section-heading"
    );
    const compactAction = declarationsAtMedia("(width < 600px)", ".home-company-profile__actions");

    expect(card.get("align-items")).toBe("center");
    expect(card.get("min-block-size")).toBe("132px");
    expect(mark.get("inline-size")).toBe("72px");
    expect(mark.get("min-block-size")).toBe("72px");
    expect(action.get("flex")).toBe("0 0 auto");
    expect(action.get("margin")).toBe("0");
    expect(copy.get("justify-content")).toBe("center");
    expect(copy.get("margin")).toBe("0");
    expect(copy.get("min-block-size")).toBe("72px");
    expect(compactCard.get("flex-direction")).toBe("column");
    expect(compactCopy.get("text-align")).toBe("center");
    expect(compactAction.get("inline-size")).toBe("100%");
  });

  it("starts revealing the leading devices within 200ms of starting the staged reveal", () => {
    const hero = declarations(
      ".site-main > .home-section--hero--homeHeroV2:first-of-type .home-hero"
    );
    expect(hero.get("--hero-entry-step")).toBe("calc(40ms / var(--hero-time-divisor, 1))");
    expect(hero.get("--hero-headline-delay")).toBe("var(--hero-entry-step)");
    for (const [index, part] of ["subtitle", "cta", "media", "mobile"].entries()) {
      expect(hero.get(`--hero-${part}-delay`)).toBe(`calc(${index + 2} * var(--hero-entry-step))`);
    }
    expect(hero.has("animation")).toBe(false);
  });

  it("skips offscreen section rendering while preserving an intrinsic scroll size", () => {
    const offscreenSections = declarations(".site-main > .home-section:not(:first-of-type)");

    expect(offscreenSections.get("content-visibility")).toBe("auto");
    expect(offscreenSections.get("contain-intrinsic-block-size")).toBe("auto 800px");
  });

  it("skips the shared offscreen footer until it approaches the viewport", () => {
    const footer = shellDeclarations(".shell-footer");

    expect(footer.get("content-visibility")).toBe("auto");
    expect(footer.get("contain-intrinsic-block-size")).toBe("auto 680px");
    for (const [query, size, groups, legal] of [
      ["(width < 600px)", 1200, 552, 132],
      ["(600px <= width < 840px)", 1080, 520, 80]
    ] as const) {
      const estimate = (selector: string) =>
        shellDeclarationsAtMedia(query, selector).get("contain-intrinsic-block-size");
      expect(estimate(".shell-footer")).toBe(`auto ${size}px`);
      expect(estimate(".shell-footer-groups")).toBe(`auto ${groups}px`);
      expect(estimate(".shell-footer-legal")).toBe(`auto ${legal}px`);
    }
  });

  it("keeps Device Hero media independent of the native layered grid", () => {
    expect(css).not.toContain("docs/design/ui-ux");
    expect(figmaCss).not.toContain(".home-hero__background-media");
    expect(figmaCss).toContain(".home-hero__grid-still");
    expect(figmaCss).toContain("transform: none");
    expect(figmaCss).toContain(".home-hero__device--browser");
    expect(figmaCss).toContain(".home-hero__device--mobile");
    expect(figmaCss).toContain(".home-hero__device-fade");
    expect(figmaCss).not.toContain(".product-browser__workspace");
    expect(figmaCss).not.toContain(".product-mobile-card");
  });

  it("pauses both native and customized decoration layers with the Device Hero", () => {
    const paused = figmaDeclarations(
      '.home-section--hero--homeHeroV2:has(.home-hero__motion-sentinel:not([data-hero-motion-state="running"])) .section-art__layer .section-art__pattern'
    );
    expect(paused.get("animation-play-state")).toBe("paused");
  });

  it("keeps the Hero full-bleed and fluid across all five MD3 responsive contracts", () => {
    const hero = declarationsAtMedia("(1200px <= width < 1600px)", ".home-hero");
    const headline = declarationsAtMedia("(1200px <= width < 1600px)", ".home-hero__headline");
    const headlineBase = figmaDeclarations(".home-hero__headline");
    const arabicHeadline = figmaDeclarations('.site-shell[lang="ar"] .home-hero__headline');
    const eyebrow = figmaDeclarations(".home-hero__eyebrow");
    const leftOrb = figmaDeclarations(
      '.section-art__layer[data-layer="leftOrb"] .section-art__pattern',
      backgroundRoot
    );
    const rightOrb = figmaDeclarations(
      '.section-art__layer[data-layer="rightOrb"] .section-art__pattern',
      backgroundRoot
    );
    const phraseViewport = motionDeclarations(".cms-managed-text__rotation");
    const phrase = motionDeclarations(".cms-managed-text__measure, .cms-managed-text__phrase");
    const shape = figmaDeclarations(".home-hero__shape", backgroundRoot);
    const circleShape = figmaDeclarations(
      '.home-hero__shape[data-hero-shape-kind="circle"]',
      backgroundRoot
    );
    const device = figmaDeclarations(".home-hero__device");
    const deviceImage = figmaDeclarations(".home-hero__device .cms-media img");
    const deviceFallback = figmaDeclarations(".home-hero__device .empty-media");
    const primaryDesktopDevice = figmaDeclarations(
      ".home-hero__device--browser.home-hero__device--primary"
    );
    const primaryMobileDevice = figmaDeclarations(
      ".home-hero__device--mobile.home-hero__device--primary"
    );
    const fade = figmaDeclarations(".home-hero__device-fade");
    const heroCta = figmaDeclarations(".home-hero__copy .home-widget__actions .cms-link");
    const heroCopy = figmaDeclarations(".home-hero__copy");
    const motionToggle = figmaDeclarations(".home-hero__motion-toggle");
    const sineGrid = figmaDeclarations(".home-hero__sine-grid");

    expect(hero.get("block-size")).toBe("auto");
    expect(hero.get("min-block-size")).toBe("0");
    expect(
      declarationsAtMedia("(1200px <= width < 1600px)", ".home-hero__media").get("block-size")
    ).toBe("auto");
    expect(hero.get("padding-block-start")).toBe("var(--block-edge-space, 64px)");
    expect(
      figmaDeclarations(".home-section.home-section--hero--homeHeroV2").get("padding-block")
    ).toBe("0");
    expect(headline.get("font-size")).toBe("48px");
    expect(headline.get("line-height")).toBe("1.18");
    expect(arabicHeadline.get("line-height")).toBe("1.5");
    expect(headline.get("margin-block")).toBe("16px 0");
    expect(eyebrow.get("line-height")).toBe("1.25");
    expect(leftOrb.get("inline-size")).toContain("clamp(");
    expect(leftOrb.get("left")).toContain("clamp(");
    expect(leftOrb.get("inset-inline-start")).toBeUndefined();
    expect(rightOrb.get("inline-size")).toContain("clamp(");
    expect(rightOrb.get("right")).toContain("clamp(");
    expect(rightOrb.get("inset-inline-end")).toBeUndefined();
    expect(shape.get("left")).toContain("clamp(");
    expect(shape.get("top")).toContain("clamp(");
    expect(shape.get("border-radius")).toBe("min(var(--hero-shape-radius), 25%)");
    expect(circleShape.get("border-radius")).toBe("50%");
    expect(shape.get("left")).toContain("var(--hero-shape-inline-safe)");
    expect(shape.get("top")).toContain("var(--hero-shape-block-safe)");
    expect(shape.get("transform")).toContain("--hero-dissonance-x");
    expect(shape.get("transform")).toContain("--hero-dissonance-y");
    expect(sineGrid.get("block-size")).toBe("100%");
    expect(sineGrid.get("inline-size")).toBe("100%");
    expect(sineGrid.get("pointer-events")).toBe("none");
    expect(sineGrid.get("position")).toBe("absolute");
    expect(heroCopy.get("box-sizing")).toBe("border-box");
    expect(heroCopy.get("inline-size")).toBe("100%");
    expect(heroCopy.get("max-inline-size")).toBe("none");
    expect(heroCopy.get("padding-inline")).toBe("var(--hero-content-gutter)");
    expect(headlineBase.get("max-inline-size")).toBe("none");
    expect(headlineBase.get("overflow-wrap")).toBe("anywhere");
    expect(phraseViewport.get("block-size")).toBe("1lh");
    expect(phraseViewport.get("inline-size")).toBe("var(--managed-rotation-width, auto)");
    expect(phraseViewport.get("overflow-x")).toBe("visible");
    expect(phraseViewport.get("overflow-y")).toBe("clip");
    expect(phrase.get("line-height")).toBe("inherit");
    expect(phrase.get("white-space")).toBe("nowrap");
    expect(headlineBase.get("text-align")).toBe("center");
    expect(headlineBase.get("white-space")).toBe("pre-line");
    expect(fade.get("inline-size")).toBe("max(100%, 100vw)");
    expect(heroCta.get("block-size")).toBe("50px");
    expect(heroCta.get("max-block-size")).toBe("50px");
    expect(heroCta.get("padding-block")).toBe("0");
    expect(heroCta.get("transition-property")).toContain("transform");
    expect(motionToggle.get("min-block-size")).toBe("44px");
    expect(motionToggle.get("min-inline-size")).toBe("44px");
    expect(motionToggle.get("position")).toBe("absolute");
    expect(
      figmaDeclarations(".home-section .cms-section-heading__eyebrow::before").get("background")
    ).toContain("/brand/taskedin-favicon.png");
    expect(
      declarationsAtMedia("(width < 600px)", ".home-hero__copy .home-widget__actions").get(
        "grid-template-columns"
      )
    ).toBe("repeat(2, minmax(0, 1fr))");
    expect(figmaCss).toMatch(/\.home-hero__device-stage\s*{[^}]*aspect-ratio:\s*1056\s*\/\s*391/s);
    expect(device.get("block-size")).toBe("100%");
    expect(device.get("overflow")).toBe("clip");
    expect(deviceImage.get("object-fit")).toBe("cover");
    expect(deviceImage.get("object-position")).toBe("top left");
    expect(deviceFallback.get("block-size")).toBe("100%");
    expect(deviceFallback.get("min-block-size")).toBe("0");
    expect(primaryDesktopDevice.get("inset-inline")).toBe("0");
    expect(primaryDesktopDevice.get("margin-inline")).toBe("auto");
    expect(primaryMobileDevice.get("inline-size")).toBe("var(--hero-primary-device-inline-size)");
    expect(primaryMobileDevice.get("left")).toBe(
      "calc((100% - var(--hero-primary-device-inline-size)) / 2)"
    );
    expect(figmaDeclarations(".home-hero__device--browser").get("inset-block-start")).toBe("0");
    expect(figmaDeclarations(".home-hero__device--mobile").get("inset-block-start")).toBe("0");
    expect(fade.get("background")).toContain("var(--home-hero-fade-start) 0%");
    expect(fade.get("background")).toContain("var(--color-surface-default) 100%");
    expect(
      figmaDeclarations(".home-section.home-section--cards_grid--showcaseSlider").get("background")
    ).toBe("var(--color-surface-default)");

    for (const query of [
      "(width < 600px)",
      "(600px <= width < 840px)",
      "(840px <= width < 1200px)",
      "(1200px <= width < 1600px)",
      "(width >= 1600px)"
    ]) {
      expect(figmaCss).toContain(`@media ${query}`);
    }

    for (const [query, size] of [
      ["(width < 600px)", "32px"],
      ["(600px <= width < 840px)", "38px"],
      ["(840px <= width < 1200px)", "42px"],
      ["(1200px <= width < 1600px)", "48px"],
      ["(width >= 1600px)", "52px"]
    ] as const) {
      expect(declarationsAtMedia(query, ".home-hero__headline").get("font-size")).toBe(size);
    }

    for (const query of ["(width < 600px)", "(600px <= width < 840px)"]) {
      const block = figmaRoot.nodes.filter(
        (node) => node.type === "atrule" && node.name === "media" && node.params === query
      );
      expect(block.toString()).toContain(".home-hero__device--browser");
      expect(block.toString()).toContain(".home-hero__device--mobile");
      expect(block.toString()).not.toMatch(/\.home-hero__device--mobile\s*{[^}]*display:\s*none/s);
    }

    expect(declarationsAtMedia("(width >= 1600px)", ".home-hero").get("inline-size")).toBe("100%");
  });
});
