import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

const packageJson = JSON.parse(
  readFileSync(new URL("../../package.json", import.meta.url), "utf8")
) as { scripts?: Record<string, string> };
const sharedValidationPackageJson = JSON.parse(
  readFileSync(
    new URL("../../../../packages/shared-types-validation/package.json", import.meta.url),
    "utf8"
  )
) as { sideEffects?: boolean };
const postcssConfig = readFileSync(new URL("../../postcss.config.mjs", import.meta.url), "utf8");
const popupLeadForm = readFileSync(
  new URL("../components/popup/popup-lead-form.tsx", import.meta.url),
  "utf8"
);
const serviceRequestForm = readFileSync(
  new URL("../components/service-request-form.tsx", import.meta.url),
  "utf8"
);
const contactWidgets = readFileSync(
  new URL("../components/widgets/contact-widgets.tsx", import.meta.url),
  "utf8"
);
const legacyWidgets = readFileSync(
  new URL("../components/widgets/legacy-widgets.tsx", import.meta.url),
  "utf8"
);
const contactServiceRequestIsland = readFileSync(
  new URL("../components/widgets/contact-service-request-island.client.tsx", import.meta.url),
  "utf8"
);
const routeClientIsland = readFileSync(
  new URL("../components/interaction/route-client-island.tsx", import.meta.url),
  "utf8"
);
const publicShell = readFileSync(
  new URL("../components/public-shell.tsx", import.meta.url),
  "utf8"
);
const livePromotionalPopup = readFileSync(
  new URL("../components/popup/live-promotional-popup.client.tsx", import.meta.url),
  "utf8"
);
const scrollToTop = readFileSync(
  new URL("../components/shell/scroll-to-top.client.tsx", import.meta.url),
  "utf8"
);
const motionBoundary = readFileSync(
  new URL("../components/interaction/motion-boundary.tsx", import.meta.url),
  "utf8"
);
const motionBoundaryController = readFileSync(
  new URL("../components/interaction/motion-boundary-controller.client.tsx", import.meta.url),
  "utf8"
);
const livePublicPageRenderer = readFileSync(
  new URL("../components/live-public-page-renderer.tsx", import.meta.url),
  "utf8"
);

describe("public production build pipeline", () => {
  it("uses webpack to avoid the catch-all Turbopack client-reference group", () => {
    expect(packageJson.scripts?.build).toBe(
      "node ../../infrastructure/scripts/run-next-with-root-env.mjs next build --webpack"
    );
    expect(packageJson.scripts?.start).toBe(
      "node ../../infrastructure/scripts/run-next-with-root-env.mjs next start -H 0.0.0.0 -p 3000"
    );
  });

  it("keeps the no-plugin PostCSS configuration valid for the production builder", () => {
    expect(postcssConfig).toMatch(/plugins\s*:\s*\{\s*\}/u);
  });

  it("allows webpack to prune unused shared validation modules from public client bundles", () => {
    expect(sharedValidationPackageJson.sideEffects).toBe(false);
  });

  it("keeps interactive public forms off the Zod-backed root validation entry", () => {
    for (const source of [popupLeadForm, serviceRequestForm]) {
      expect(source).toContain("@taskedin/shared-types-validation/public-form-runtime");
      expect(source).not.toMatch(/\bSchema\.safeParse\b/u);
    }
  });

  it("loads the Contact service-request island only when its route renders it", () => {
    expect(contactWidgets).toContain("ContactServiceRequestIsland");
    expect(contactWidgets).not.toContain('from "../service-request-form"');
    expect(legacyWidgets).toContain("ContactServiceRequestIsland");
    expect(legacyWidgets).not.toContain('from "../service-request-form"');
    expect(contactServiceRequestIsland).toContain("createRouteClientIsland");
    expect(contactServiceRequestIsland).toContain('import("../service-request-form")');
    expect(routeClientIsland).toContain('from "next/dynamic"');
  });

  it("keeps the scroll-to-top control on its native browser path", () => {
    expect(scrollToTop).not.toContain("requestPageScroll");
    expect(scrollToTop).toContain("window.scrollTo");
  });

  it.each([
    ["hero-visual", "hero-decorations"],
    ["features-wheel-widget", "feature-option-wheel"],
    ["pricing-widget", "pricing-cards"],
    ["solution-tabs-widget", "solution-tabs"]
  ])("keeps %s interaction code off unrelated CMS routes", (widget, interaction) => {
    const renderer = readFileSync(
      new URL(`../components/widgets/${widget}.tsx`, import.meta.url),
      "utf8"
    );
    const islands = readFileSync(
      new URL("../components/interaction/home-interaction-islands.client.tsx", import.meta.url),
      "utf8"
    );
    expect(renderer).toContain("home-interaction-islands.client");
    expect(renderer).not.toContain(`/${interaction}.client"`);
    expect(islands).toContain(`import("./${interaction}.client")`);
  });

  it("keeps renderer helpers out of the initial interaction labels", () => {
    const labels = readFileSync(
      new URL("../components/interaction/interaction-labels.ts", import.meta.url),
      "utf8"
    );
    expect(labels).not.toContain("home-widget-helpers");
  });

  it("hydrates the leading hero independently and waits for offscreen Home interactions", () => {
    const islands = readFileSync(
      new URL("../components/interaction/home-interaction-islands.client.tsx", import.meta.url),
      "utf8"
    );
    expect(islands).toContain('.home-hero__decorations", hydration: "independent"');
    expect(islands).toContain('.features-wheel-layout", hydration: "on-approach"');
    expect(islands).toContain('.home-tabs", hydration: "on-approach"');
  });

  it("defers the popup dialog bundle and its stylesheet to eligible campaigns", () => {
    expect(publicShell).toContain("LivePromotionalPopup");
    expect(publicShell).not.toContain('from "./popup/promotional-popup.client"');
    expect(livePromotionalPopup).toContain("installPopupSchedule");
    expect(readFileSync(new URL("../app/globals.css", import.meta.url), "utf8")).not.toContain(
      "promotional-popup.css"
    );
    expect(livePromotionalPopup).toContain('import("./promotional-popup.client")');
    expect(livePromotionalPopup).not.toContain('from "./popup-dialog"');
  });

  it("replays section motion from one shared controller without hydrating every section subtree", () => {
    expect(motionBoundary).not.toContain('"use client"');
    expect(motionBoundary).not.toMatch(/\buse(?:Effect|Ref|State)\b/u);
    expect(motionBoundary).toContain("data-motion-config");
    expect(motionBoundary).not.toContain("data-motion-intensity");
    expect(motionBoundary).not.toContain("data-motion-section");
    expect(motionBoundaryController).toContain('"use client"');
    expect(motionBoundaryController).toContain("querySelectorAll");
    expect(motionBoundaryController).not.toContain('from "./motion-boundary"');
    expect(motionBoundaryController).not.toContain('motionState = "hero-prepared"');
    expect(motionBoundaryController).not.toContain("initialOneTimeMotionBoundaryState");
    expect(motionBoundaryController).not.toContain("data.motionRevealed");
    expect(motionBoundaryController).toContain('window.addEventListener("scroll", trackDirection');
    expect(motionBoundaryController).toContain("requestAnimationFrame");
    expect(livePublicPageRenderer).toContain("MotionBoundaryController");
  });
});
