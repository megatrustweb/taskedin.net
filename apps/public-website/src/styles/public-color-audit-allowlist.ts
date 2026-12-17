export type PublicColorAuditAllowlistEntry = Readonly<{
  file: string;
  property: string;
  reason: string;
  selector: string;
  value: string;
}>;

export const AUDITED_PUBLIC_COLOR_FILES = [
  "../app/admin-preview/preview.css",
  "../app/admin-preview/preview-drag.css",
  "../app/globals.css",
  "../components/app-download/app-download-choice.module.css",
  "../components/custom-code/custom-code.module.css",
  "../components/feedback/public-page-loader.module.css",
  "../components/interaction/country-picker.module.css",
  "../components/interaction/pricing-offer.module.css",
  "../components/interaction/pricing-quote-form.module.css",
  "../components/shell/brand-appearance.module.css",
  "./tokens.css",
  "./color-scheme.css",
  "./color-scheme-transition.css",
  "./base.css",
  "./layout.css",
  "./motion.css",
  "./primitives.css",
  "./block-presentation.css",
  "./block-buttons.css",
  "./section-background.css",
  "./shell.css",
  "./home-widgets.css",
  "./home-figma.css",
  "./about-figma.css",
  "./about-timeline.css",
  "./about-timeline-effects.css",
  "./about-scroll-reveal.css",
  "./about-experience.css",
  "./about-capabilities.css",
  "./about-journey.css",
  "./feature-detail.css",
  "./feature-detail-sections.css",
  "./feature-detail-cta.css",
  "./feature-detail-responsive.css",
  "./feature-detail-variants.css",
  "./feature-guide.css",
  "./features-index.css",
  "./features-directory.css",
  "./pricing-page.css",
  "./pricing-plans.css",
  "./pricing-comparison.css",
  "./pricing-support.css",
  "./blogs-index.css",
  "./blogs-cards.css",
  "./blogs-discovery.css",
  "./blog-layout.css",
  "./blog-detail.css",
  "./blog-reading.css",
  "./onboarding.css",
  "./onboarding-library.css",
  "./onboarding-posters.css",
  "./faqs.css",
  "./faqs-directory.css",
  "./faqs-resources.css",
  "./contact.css",
  "./contact-channels.css",
  "./contact-request.css",
  "./service-request-controls.css",
  "./policy.css",
  "./policy-reading.css",
  "./policy-resources.css",
  "./promotional-popup.css",
  "./status-message.css"
] as const;

export const PUBLIC_COLOR_AUDIT_ALLOWLIST: readonly PublicColorAuditAllowlistEntry[] = [
  {
    file: "app-download-choice.module.css",
    property: "background",
    reason: "Official store badge artwork is presented on its fixed black brand canvas.",
    selector: ".storeLink",
    value: "#080808"
  },
  {
    file: "layout.css",
    property: "background",
    reason: "Decorative branded placeholder wash; semantic surface is supplied by the next layer.",
    selector: ".media-fallback",
    value: "rgb(113 80 156 / 14%)"
  },
  {
    file: "layout.css",
    property: "background",
    reason: "Decorative branded placeholder wash; semantic surface is supplied by the next layer.",
    selector: ".media-fallback",
    value: "rgb(110 187 185 / 12%)"
  },
  {
    file: "layout.css",
    property: "background",
    reason: "Decorative populated-media tint remains transparent over a semantic surface.",
    selector: ".media-fallback.populated",
    value: "rgb(113 80 156 / 18%)"
  },
  {
    file: "layout.css",
    property: "background",
    reason: "Decorative populated-media tint remains transparent over a semantic surface.",
    selector: ".media-fallback.populated",
    value: "rgb(110 187 185 / 12%)"
  },
  {
    file: "primitives.css",
    property: "background",
    reason: "Empty-media artwork uses the approved brand wash above a semantic fallback surface.",
    selector: ".empty-media",
    value: "rgb(113 80 156 / 12%)"
  },
  {
    file: "primitives.css",
    property: "background",
    reason: "Empty-media artwork uses the approved brand wash above a semantic fallback surface.",
    selector: ".empty-media",
    value: "rgb(110 187 185 / 10%)"
  },
  {
    file: "primitives.css",
    property: "mask-image",
    reason: "Black is alpha-only mask math and never paints visible content.",
    selector: '.background-decoration[data-decoration="gridDots"] .background-decoration__shape',
    value: "black"
  },
  {
    file: "shell.css",
    property: "mask-image",
    reason: "The antigravity vignette uses black only as mask alpha, not as a rendered color.",
    selector: ".taskedin-antigravity-background::after",
    value: "rgb(0 0 0 / 52%)"
  }
];
