import { readStylesheet } from "./read-stylesheet";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const globals = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");

const familyStyles = {
  "../components/widgets/families/about-widget-family.tsx": [
    "about-figma.css",
    "about-timeline.css",
    "about-experience.css",
    "about-capabilities.css",
    "about-journey.css",
    "about-timeline-effects.css",
    "about-scroll-reveal.css"
  ],
  "../components/widgets/families/blogs-widget-family.tsx": [
    "blog-layout.css",
    "blogs-index.css",
    "blogs-cards.css",
    "blogs-discovery.css"
  ],
  "../components/widgets/families/legacy-widget-family.tsx": [
    "blog-detail.css",
    "blog-reading.css",
    "feature-guide.css"
  ],
  "../components/widgets/families/contact-widget-family.tsx": ["contact.css"],
  "../components/widgets/families/faqs-widget-family.tsx": [
    "faqs.css",
    "faqs-directory.css",
    "faqs-resources.css"
  ],
  "../components/widgets/families/feature-detail-widget-family.tsx": ["feature-detail.css"],
  "../components/widgets/families/features-widget-family.tsx": [
    "features-index.css",
    "features-directory.css"
  ],
  "../components/widgets/families/home-widget-family.tsx": [
    "home-widgets.css",
    "home-figma.css",
    "home-plan-offers.css",
    "home-plan-art.css",
    "home-plan-modules.css"
  ],
  "../components/widgets/families/onboarding-widget-family.tsx": [
    "onboarding.css",
    "onboarding-library.css",
    "onboarding-posters.css"
  ],
  "../components/widgets/families/policy-widget-family.tsx": ["policy.css"],
  "../components/widgets/families/pricing-widget-family.tsx": ["pricing-page.css"]
} as const;

const familyModules = Object.keys(familyStyles);

describe("public stylesheet ownership", () => {
  it("loads editor selection and preview styles only on the preview route", () => {
    const preview = readFileSync(new URL("../app/admin-preview/page.tsx", import.meta.url), "utf8");
    expect(preview).toContain('import "./preview.css"');
    expect(globals).not.toMatch(
      /\.admin-live-preview|\.admin-preview-widget-boundary|preview\.css/
    );
    expect(globals).toContain('@import "../styles/block-presentation.css"');
  });
  it("applies heading controls and all responsive windows to real section content", () => {
    const css = readFileSync(new URL("./block-presentation.css", import.meta.url), "utf8");
    expect(css).toContain('.section-shell[data-heading-scale="compact"]');
    expect(css).toContain('.section-shell[data-heading-scale="large"]');
    for (const selector of [
      ".home-hero__headline",
      ".cms-section-heading > h2",
      ".feature-detail-hero__layout",
      ".policy-hero",
      ".features-card-grid",
      ".blogs-index-card__copy"
    ])
      expect(css).toContain(selector);
    for (const size of ["compact", "medium", "expanded", "large", "extra-large"]) {
      expect(css).toContain(`[data-layout-${size}="stack"]`);
      expect(css).toContain(`[data-density-${size}="compact"]`);
    }
  });

  it("keeps route-family styles out of the root render-blocking bundle", () => {
    for (const styles of Object.values(familyStyles)) {
      for (const stylesheet of styles) expect(globals).not.toContain(stylesheet);
    }
  });

  it("keeps footer presentation independent of the active block families", () => {
    for (const stylesheet of Object.values(familyStyles).flat()) {
      const css = readStylesheet(new URL(stylesheet, import.meta.url));
      expect(css, stylesheet).not.toContain(".shell-footer");
    }
  });

  it("keeps route-family CSS imports out of the catch-all renderer graph", () => {
    for (const sourcePath of familyModules) {
      const source = readFileSync(new URL(sourcePath, import.meta.url), "utf8");
      expect(source).not.toContain("styles/");
    }
  });

  it("selects generated family assets from both live and preview renderers", () => {
    const component = readFileSync(
      new URL("../components/public-family-styles.tsx", import.meta.url),
      "utf8"
    );
    const publicShell = readFileSync(
      new URL("../components/public-shell.tsx", import.meta.url),
      "utf8"
    );
    const preview = readFileSync(
      new URL("../app/admin-preview/admin-live-preview.client.tsx", import.meta.url),
      "utf8"
    );
    const packageJson = readFileSync(new URL("../../package.json", import.meta.url), "utf8");

    expect(component).toContain("PUBLIC_STYLE_ASSETS");
    expect(component).toContain('rel="stylesheet"');
    expect(component).toContain('precedence="public-family"');
    expect(publicShell).toContain("<PublicFamilyStyles");
    expect(preview).toContain("<PublicFamilyStyles");
    expect(packageJson).toContain(
      '"prebuild": "node ../../infrastructure/scripts/build-public-style-assets.mjs"'
    );
    expect(packageJson).toContain(
      '"predev": "node ../../infrastructure/scripts/build-public-style-assets.mjs"'
    );
  });

  it("keeps shared shell styles at the root and loads popup styles with the dialog", () => {
    expect(globals).toContain("shell.css");
    expect(globals).toContain("motion.css");
    expect(globals).toContain("status-message.css");
    const dialog = readFileSync(
      new URL("../components/popup/promotional-popup.client.tsx", import.meta.url),
      "utf8"
    );
    expect(globals).not.toContain("promotional-popup.css");
    expect(dialog).toContain('import "../../styles/promotional-popup.css"');
  });
});
