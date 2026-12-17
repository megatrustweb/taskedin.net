import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  buildPublicMediaMap,
  selectPublicMedia,
  type ReadyPublicMedia
} from "../../lib/public-media";
import { BackgroundDecoration } from "./background-decoration";
import { CmsLink } from "./cms-link";
import { CmsMedia } from "./cms-media";
import { EmptyMedia } from "./empty-media";
import { SectionHeading } from "./section-heading";
import { SectionShell } from "./section-shell";

const readyMedia: ReadyPublicMedia = {
  alt: "Team dashboard",
  aspectRatio: "1600 / 900",
  decorative: false,
  focalPoint: { x: 0.25, y: 0.75 },
  height: 900,
  id: "dashboard",
  mimeType: "image/png",
  sources: [
    {
      mimeType: "image/avif",
      srcSet: "https://cdn.taskedin.test/dashboard-640.avif 640w"
    },
    {
      mimeType: "image/webp",
      srcSet: "https://cdn.taskedin.test/dashboard-640.webp 640w"
    }
  ],
  src: "https://cdn.taskedin.test/dashboard.png",
  status: "ready",
  width: 1600
};

describe("CmsMedia", () => {
  it("renders semantic responsive image markup with stable dimensions and focal position", () => {
    const markup = renderToStaticMarkup(
      createElement(CmsMedia, {
        media: readyMedia,
        sizes: "(max-width: 839px) 100vw, 50vw"
      })
    );

    expect(markup).toContain("<picture");
    expect(markup).toContain('type="image/avif"');
    expect(markup).toContain('type="image/webp"');
    expect(markup).toContain('sizes="(max-width: 839px) 100vw, 50vw"');
    expect(markup).toContain('alt="Team dashboard"');
    expect(markup).toContain('width="1600"');
    expect(markup).toContain('height="900"');
    expect(markup).toContain('loading="lazy"');
    expect(markup).toContain("aspect-ratio:1600 / 900");
    expect(markup).toContain("object-position:25% 75%");
    expect(markup).not.toContain('fetchPriority="high"');
  });

  it("uses eager loading and high fetch priority only when explicitly prioritized", () => {
    const normalMarkup = renderToStaticMarkup(
      createElement(CmsMedia, { media: readyMedia, sizes: "100vw" })
    );
    const priorityMarkup = renderToStaticMarkup(
      createElement(CmsMedia, { media: readyMedia, priority: true, sizes: "100vw" })
    );

    expect(normalMarkup).not.toContain('fetchPriority="high"');
    expect(priorityMarkup).toContain('loading="eager"');
    expect(priorityMarkup).toContain('fetchPriority="high"');
  });

  it("revalidates responsive source MIME types at the component boundary", () => {
    const mediaWithUnsupportedSource = {
      ...readyMedia,
      sources: [
        ...readyMedia.sources,
        {
          mimeType: "image/svg+xml",
          srcSet: "https://cdn.taskedin.test/decorative.svg 640w"
        }
      ]
    } as ReadyPublicMedia;

    const markup = renderToStaticMarkup(
      createElement(CmsMedia, { media: mediaWithUnsupportedSource, sizes: "100vw" })
    );

    expect(markup).toContain('type="image/avif"');
    expect(markup).not.toContain('type="image/svg+xml"');
    expect(markup).not.toContain("decorative.svg");
  });

  it("renders required missing media accessibly and omits optional media cleanly", () => {
    const missingMarkup = renderToStaticMarkup(
      createElement(CmsMedia, {
        media: {
          aspectRatio: "16 / 9",
          label: "الصورة غير متاحة",
          status: "missing"
        },
        sizes: "100vw"
      })
    );

    expect(missingMarkup).toContain('role="img"');
    expect(missingMarkup).toContain('aria-label="الصورة غير متاحة"');
    expect(missingMarkup).toContain("aspect-ratio:16 / 9");
    expect(renderToStaticMarkup(createElement(CmsMedia, { media: null, sizes: "100vw" }))).toBe("");
  });

  it("omits contradictory required decorative media when its asset is missing", () => {
    const selected = selectPublicMedia(buildPublicMediaMap([]), {
      apiBaseUrl: "https://cms.taskedin.test/api/v1",
      language: "en",
      mediaId: "missing-decoration",
      required: true,
      usage: "decorative"
    });

    expect(selected).toBeNull();
    expect(renderToStaticMarkup(createElement(CmsMedia, { media: selected, sizes: "100vw" }))).toBe(
      ""
    );
  });

  it("keeps contradictory required decorative media hidden from assistive technology when ready", () => {
    const selected = selectPublicMedia(
      buildPublicMediaMap([
        {
          altTextAr: "زخرفة",
          altTextEn: "Decoration",
          height: 900,
          id: "ready-decoration",
          mimeType: "image/png",
          url: "/uploads/decoration.png",
          variants: [],
          width: 1600
        }
      ]),
      {
        apiBaseUrl: "https://cms.taskedin.test/api/v1",
        language: "en",
        mediaId: "ready-decoration",
        required: true,
        usage: "decorative"
      }
    );
    const markup = renderToStaticMarkup(
      createElement(CmsMedia, { media: selected, sizes: "100vw" })
    );

    expect(markup).toContain('alt=""');
    expect(markup).toContain('aria-hidden="true"');
    expect(markup).not.toContain("Decoration");
  });
});

describe("EmptyMedia", () => {
  it("hides a decorative reserved-space fallback from assistive technology", () => {
    const markup = renderToStaticMarkup(
      createElement(EmptyMedia, { aspectRatio: "1 / 1", decorative: true, label: "" })
    );

    expect(markup).toContain('aria-hidden="true"');
    expect(markup).not.toContain('role="img"');
    expect(markup).not.toContain("Media unavailable");
  });
});

describe("SectionShell", () => {
  it("renders allowlisted presentation attributes with optional container behavior", () => {
    const contained = renderToStaticMarkup(
      createElement(SectionShell, {
        alignment: "center",
        background: "gradientGlow",
        children: createElement("p", null, "Solutions"),
        density: "spacious",
        headingScale: "large",
        labelledBy: "solutions-title",
        presentation: "split",
        width: "narrow"
      })
    );
    const uncontained = renderToStaticMarkup(
      createElement(SectionShell, {
        children: createElement("p", null, "Full bleed"),
        contained: false,
        presentation: "stack"
      })
    );

    expect(contained).toContain("<section");
    expect(contained).toContain('aria-labelledby="solutions-title"');
    expect(contained).toContain('data-background="gradientGlow"');
    expect(contained).toContain('data-density="spacious"');
    expect(contained).toContain('data-heading-scale="large"');
    expect(contained).toContain('data-width="narrow"');
    expect(contained).toContain('data-alignment="center"');
    expect(contained).toContain('data-presentation="split"');
    expect(contained).toContain('class="section-shell__container"');
    expect(uncontained).not.toContain("section-shell__container");
  });

  it("falls back rather than reflecting runtime values outside the allowlists", () => {
    const markup = renderToStaticMarkup(
      createElement(SectionShell, {
        background: "url(https://attacker.invalid/pixel)" as "none",
        children: "Safe content",
        density: "oversized" as "comfortable",
        headingScale: "huge" as "default",
        presentation: "<script>" as "default",
        width: "calc(999vw)" as "content"
      })
    );

    expect(markup).toContain('data-background="none"');
    expect(markup).toContain('data-density="comfortable"');
    expect(markup).toContain('data-heading-scale="default"');
    expect(markup).toContain('data-presentation="default"');
    expect(markup).toContain('data-width="content"');
    expect(markup).not.toContain("attacker.invalid");
    expect(markup).not.toContain("&lt;script&gt;");
  });
});

describe("SectionHeading", () => {
  it("preserves the selected semantic heading level with localized supporting copy", () => {
    const markup = renderToStaticMarkup(
      createElement(SectionHeading, {
        description: "حلول متكاملة لكل فريق",
        eyebrow: "حلول Taskedin",
        id: "solutions-title",
        level: 3,
        title: "اعمل بوضوح"
      })
    );

    expect(markup).toContain('class="cms-section-heading"');
    expect(markup).toContain('<h3 id="solutions-title">اعمل بوضوح</h3>');
    expect(markup).not.toContain("<h2");
    expect(markup).toContain("حلول Taskedin");
    expect(markup).toContain("حلول متكاملة لكل فريق");
  });

  it("prefers inline highlights over the legacy accent substring", () => {
    const markup = renderToStaticMarkup(
      createElement(SectionHeading, {
        accentText: "integrated system",
        title:
          "An integrated system that brings your <highlight>operational processes</highlight> together"
      })
    );

    expect(markup.match(/cms-managed-text__highlight/g)).toHaveLength(1);
    expect(markup).toContain(">operational processes</span>");
    expect(markup).not.toContain("cms-section-heading__accent");
    expect(markup).not.toContain("&lt;highlight&gt;");
  });

  it("keeps legacy accentText compatible when inline syntax is absent or malformed", () => {
    const legacy = renderToStaticMarkup(
      createElement(SectionHeading, {
        accentText: "operational processes",
        title: "Bring your operational processes together"
      })
    );
    const malformed = renderToStaticMarkup(
      createElement(SectionHeading, {
        accentText: "operational processes",
        title: "Bring your operational processes <highlight>together"
      })
    );

    expect(legacy).toContain(
      '<span class="cms-section-heading__accent">operational processes</span>'
    );
    expect(malformed).toContain(
      '<span class="cms-section-heading__accent">operational processes</span>'
    );
    expect(malformed).toContain("&lt;highlight&gt;together");
  });
});

describe("CmsLink", () => {
  it("renders an accessible whole-label swap for enabled primary links", () => {
    const primary = renderToStaticMarkup(
      createElement(
        CmsLink,
        { href: "/start", kind: "internal", state: "enabled", variant: "primary" },
        "Start"
      )
    );
    const secondary = renderToStaticMarkup(
      createElement(
        CmsLink,
        { href: "/about", kind: "internal", state: "enabled", variant: "secondary" },
        "About"
      )
    );
    const arabic = renderToStaticMarkup(
      createElement(
        CmsLink,
        { href: "/ar/start", kind: "internal", state: "enabled", variant: "primary" },
        "ابدأ الآن"
      )
    );

    expect(primary).toContain('<span class="sr-only">Start</span>');
    expect(primary).toContain('aria-hidden="true" class="cms-link__letter-swap"');
    expect(primary).not.toContain("cms-link__letter-slot");
    expect(primary).not.toContain("--cms-link-letter-index");
    expect(
      primary.match(/class="cms-link__letter-face cms-link__letter-face--front"/g)
    ).toHaveLength(1);
    expect(
      primary.match(/class="cms-link__letter-face cms-link__letter-face--back"/g)
    ).toHaveLength(1);
    expect(primary.match(/>Start<\/span>/g)).toHaveLength(3);
    expect(secondary).not.toContain("cms-link__letter-swap");
    expect(arabic).not.toContain("cms-link__letter-slot");
    expect(arabic.match(/>ابدأ الآن<\/span>/g)).toHaveLength(3);
  });

  it("renders safe internal, external new-tab, and tracked destinations", () => {
    const internal = renderToStaticMarkup(
      createElement(CmsLink, { href: "/about", kind: "internal", state: "enabled" }, "About")
    );
    const external = renderToStaticMarkup(
      createElement(
        CmsLink,
        {
          href: "https://taskedin.test/trial",
          kind: "external",
          newTab: true,
          state: "enabled"
        },
        "Trial"
      )
    );
    const tracked = renderToStaticMarkup(
      createElement(
        CmsLink,
        {
          href: "https://taskedin.test/profile.pdf",
          kind: "external",
          state: "enabled",
          tracking: { eventName: "company_profile_download_click" }
        },
        "Profile"
      )
    );

    expect(internal).toContain('href="/about"');
    expect(external).toContain('target="_blank"');
    expect(external).toContain('rel="noopener noreferrer"');
    expect(tracked).toContain('href="https://taskedin.test/profile.pdf"');
  });

  it("renders explicit disabled state and omits invalid or omitted links without a hash fallback", () => {
    const disabled = renderToStaticMarkup(
      createElement(CmsLink, { state: "disabled", variant: "primary" }, "Coming soon")
    );
    const invalid = renderToStaticMarkup(
      createElement(
        CmsLink,
        { href: "javascript:alert(1)", kind: "external", state: "enabled" },
        "Unsafe"
      )
    );
    const omitted = renderToStaticMarkup(createElement(CmsLink, { state: "omitted" }));

    expect(disabled).toContain('aria-disabled="true"');
    expect(disabled).not.toContain("href=");
    expect(invalid).toBe("");
    expect(omitted).toBe("");
    expect(`${disabled}${invalid}${omitted}`).not.toContain('href="#"');
  });
});

describe("BackgroundDecoration", () => {
  it("renders only fixed aria-hidden preset markup and no meaningful media", () => {
    for (const preset of ["soft", "gradientGlow", "gridDots", "floatingShapes"] as const) {
      const markup = renderToStaticMarkup(createElement(BackgroundDecoration, { preset }));
      expect(markup).toContain('aria-hidden="true"');
      expect(markup).toContain(`data-decoration="${preset}"`);
      expect(markup).not.toContain("<img");
      expect(markup).not.toContain("<source");
    }

    expect(renderToStaticMarkup(createElement(BackgroundDecoration, { preset: "none" }))).toBe("");
  });
});
