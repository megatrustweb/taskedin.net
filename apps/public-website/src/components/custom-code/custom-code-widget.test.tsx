import {
  customCodePublicConfigSchema,
  defaultPublicTheme
} from "@taskedin/shared-types-validation";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";

import type { PublicBootstrap, PublicPageWidget } from "../../lib/types";
import { CustomCodeWidget } from "./custom-code-widget";
import { preloadCustomCodeFrame } from "./custom-code-frame-island.client";

beforeAll(preloadCustomCodeFrame);

const pageWidgetId = "11111111-1111-4111-8111-111111111111";
const instanceToken = "22222222-2222-4222-8222-222222222222";
const bootstrap = { theme: defaultPublicTheme } as PublicBootstrap;

function publicWidget(overrides: Partial<PublicPageWidget> = {}): PublicPageWidget {
  return {
    id: pageWidgetId,
    ordering: 0,
    contentAr: { version: 1, frameTitle: "محتوى مخصص" },
    contentEn: { version: 1, frameTitle: "Custom content" },
    config: {
      version: 1,
      frame: { layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 2400 },
      instanceToken
    },
    widgetDefinition: {
      id: "custom-code-renderer",
      key: "custom_code",
      nameAr: "محتوى مخصص",
      nameEn: "Custom content"
    },
    ...overrides
  };
}

function draftWidget(): PublicPageWidget {
  return publicWidget({
    contentAr: { version: 1, html: "<p>AR_SOURCE_MARKER</p>", frameTitle: "محتوى مخصص" },
    contentEn: { version: 1, html: "<p>EN_SOURCE_MARKER</p>", frameTitle: "Custom content" },
    config: {
      version: 1,
      css: "p { color: #25212a; }",
      javascript: "globalThis.JS_SOURCE_MARKER = true;",
      javascriptEnabled: true,
      frame: { layout: "full_bleed", minHeight: 240, fallbackHeight: 640, maxHeight: 1600 }
    }
  });
}

describe("CustomCodeWidget", () => {
  it("keeps a validated section background around the public frame and outside its document", () => {
    const widget = publicWidget();
    const markup = renderToStaticMarkup(
      <CustomCodeWidget
        bootstrap={bootstrap}
        language="ar"
        mode={{ kind: "public" }}
        widget={{
          ...widget,
          config: {
            ...customCodePublicConfigSchema.parse(widget.config),
            sectionBackground: { fill: { type: "solid", color: "#f2ecfa" }, decorations: [] }
          }
        }}
      />
    );
    expect(markup).toContain('data-section-fill="solid"');
    expect(markup).toContain("#f2ecfa");
    expect(markup.slice(markup.indexOf("<iframe"))).not.toContain("#f2ecfa");
    expect(markup).toContain('sandbox="allow-scripts"');
  });

  it("constructs a source-free internal public URL from validated metadata", () => {
    const markup = renderToStaticMarkup(
      <CustomCodeWidget
        bootstrap={bootstrap}
        language="en"
        mode={{ kind: "public" }}
        widget={publicWidget()}
      />
    );

    expect(markup).toContain(
      `/__sandbox/custom-code/${pageWidgetId}?language=en&amp;instance=${instanceToken}`
    );
    expect(markup).toContain('sandbox="allow-scripts"');
    expect(markup).not.toContain("SOURCE_MARKER");
    expect(markup).not.toContain("javascript");
  });

  it("builds protected composition srcDoc and obeys manual JavaScript execution", () => {
    const documentNonce = "testDocumentNonceExample";
    const stopped = renderToStaticMarkup(
      <CustomCodeWidget
        bootstrap={bootstrap}
        language="en"
        mode={{
          kind: "composition",
          documentNonce,
          runtime: { executeJavaScript: false, instanceToken }
        }}
        widget={draftWidget()}
      />
    );
    const running = renderToStaticMarkup(
      <CustomCodeWidget
        bootstrap={bootstrap}
        language="en"
        mode={{
          kind: "composition",
          documentNonce,
          runtime: { executeJavaScript: true, instanceToken }
        }}
        widget={draftWidget()}
      />
    );

    expect(stopped).toContain("EN_SOURCE_MARKER");
    expect(stopped).toContain(`nonce=&quot;${documentNonce}&quot;`);
    expect(stopped).not.toContain(`nonce=&quot;${instanceToken}&quot;`);
    expect(stopped).not.toContain("JS_SOURCE_MARKER");
    expect(running).toContain("EN_SOURCE_MARKER");
    expect(running).toContain("JS_SOURCE_MARKER");
    expect(running).toContain('sandbox="allow-scripts"');
  });

  it("does not substitute a message token when the document nonce is missing", () => {
    const output = renderToStaticMarkup(
      <CustomCodeWidget
        bootstrap={bootstrap}
        language="en"
        mode={{ kind: "composition", runtime: { executeJavaScript: true, instanceToken } }}
        widget={draftWidget()}
      />
    );
    expect(output).toContain("data-custom-code-unavailable");
    expect(output).not.toContain("<iframe");
  });

  it.each(["ar", "en"] as const)(
    "renders an inert %s thumbnail without source or iframe",
    (language) => {
      const markup = renderToStaticMarkup(
        <CustomCodeWidget
          bootstrap={bootstrap}
          language={language}
          mode={{ kind: "thumbnail" }}
          widget={draftWidget()}
        />
      );

      expect(markup).toContain(language === "ar" ? "كود مخصص" : "Custom HTML / CSS / JavaScript");
      expect(markup).not.toContain("<iframe");
      expect(markup).not.toContain("SOURCE_MARKER");
    }
  );

  it("fails closed for invalid public metadata or unsafe preview source", () => {
    const warning = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const invalidPublic = renderToStaticMarkup(
      <CustomCodeWidget
        bootstrap={bootstrap}
        language="en"
        mode={{ kind: "public" }}
        widget={publicWidget({ config: { version: 1, instanceToken: "bad" } })}
      />
    );
    const invalidPreview = renderToStaticMarkup(
      <CustomCodeWidget
        bootstrap={bootstrap}
        language="en"
        mode={{
          kind: "composition",
          documentNonce: "testDocumentNonceExample",
          runtime: { executeJavaScript: true, instanceToken }
        }}
        widget={{
          ...draftWidget(),
          contentEn: {
            version: 1,
            html: "<script>globalThis.UNSAFE = true</script>",
            frameTitle: "Unsafe"
          }
        }}
      />
    );
    const leakedPublicSource = renderToStaticMarkup(
      <CustomCodeWidget
        bootstrap={bootstrap}
        language="en"
        mode={{ kind: "public" }}
        widget={publicWidget({
          contentEn: {
            version: 1,
            frameTitle: "",
            html: "<p>PUBLIC_SOURCE_MARKER</p>"
          }
        })}
      />
    );

    expect(invalidPublic).toContain("Custom content is unavailable");
    expect(invalidPreview).toContain("Custom content is unavailable");
    expect(leakedPublicSource).toContain("Custom content is unavailable");
    expect(invalidPublic).not.toContain("<iframe");
    expect(invalidPreview).not.toContain("<iframe");
    expect(invalidPreview).not.toContain("UNSAFE");
    expect(leakedPublicSource).not.toContain("PUBLIC_SOURCE_MARKER");
    warning.mockRestore();
  });

  it("themes only the outer placeholder and unavailable states around the isolated frame", () => {
    const css = readFileSync(new URL("./custom-code.module.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.frame[\s\S]*background:\s*transparent/);
    expect(css).toContain("background: var(--color-surface-elevated)");
    expect(css).toContain("border: 1px dashed var(--color-line)");
    expect(css).toContain("color: var(--color-text-muted)");
  });
});
