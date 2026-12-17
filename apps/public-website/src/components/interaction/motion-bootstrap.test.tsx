import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MotionBootstrap } from "./motion-bootstrap";

describe("MotionBootstrap", () => {
  it("places the request nonce on the pre-paint inline script", () => {
    const markup = renderToStaticMarkup(
      <MotionBootstrap nonce="0123456789abcdef0123456789abcdef" />
    );

    expect(markup).toContain('nonce="0123456789abcdef0123456789abcdef"');
  });

  it("emits a pre-paint reduced-motion-aware runtime marker", () => {
    const markup = renderToStaticMarkup(<MotionBootstrap />);

    expect(markup).toContain('id="taskedin-motion-bootstrap"');
    expect(markup).toContain("prefers-reduced-motion: reduce");
    expect(markup).toContain("motionBootstrap");
    expect(markup).toContain('"disabled"');
    expect(markup).toContain('"enabled"');
  });

  it("marks a session-dismissed marketing banner before first paint", () => {
    const markup = renderToStaticMarkup(<MotionBootstrap />);
    const script = markup.match(/<script[^>]*>([\s\S]*)<\/script>/u)?.[1];
    const documentState = { documentElement: { dataset: {} as Record<string, string> } };
    const windowState = {
      location: { pathname: "/en/features" },
      matchMedia: () => ({ matches: false }),
      sessionStorage: { getItem: () => "true" }
    };

    expect(script).toBeTypeOf("string");
    Function("document", "window", script ?? "")(documentState, windowState);

    expect(documentState.documentElement.dataset.marketingBannerDismissed).toBe("true");
    expect(documentState.documentElement.dataset.motionBootstrap).toBe("enabled");
  });

  it("skips visitor banner preferences in the editor preview", () => {
    const markup = renderToStaticMarkup(<MotionBootstrap />);
    const script = markup.match(/<script[^>]*>([\s\S]*)<\/script>/u)?.[1];
    const documentState = { documentElement: { dataset: {} as Record<string, string> } };
    let reads = 0;
    const windowState = {
      location: { pathname: "/admin-preview" },
      matchMedia: () => ({ matches: false }),
      sessionStorage: { getItem: () => ++reads }
    };
    Function("document", "window", script ?? "")(documentState, windowState);
    expect(reads).toBe(0);
    expect(documentState.documentElement.dataset.marketingBannerDismissed).toBe("false");
  });

  it("releases the pre-paint marker when hydration never takes ownership", () => {
    const markup = renderToStaticMarkup(<MotionBootstrap />);
    const script = markup.match(/<script[^>]*>([\s\S]*)<\/script>/u)?.[1];
    const documentState = { documentElement: { dataset: {} as Record<string, string> } };
    let fallback: (() => void) | undefined;
    let fallbackDelay = 0;
    const windowState = {
      location: { pathname: "/" },
      matchMedia: () => ({ matches: false }),
      sessionStorage: { getItem: () => null },
      setTimeout: (callback: () => void, delay: number) => {
        fallback = callback;
        fallbackDelay = delay;
        return 1;
      }
    };

    expect(script).toBeTypeOf("string");
    Function("document", "window", script ?? "")(documentState, windowState);
    expect(documentState.documentElement.dataset.motionBootstrap).toBe("enabled");
    expect(fallbackDelay).toBe(3_000);

    documentState.documentElement.dataset.motionBootstrap = "ready";
    fallback?.();
    expect(documentState.documentElement.dataset.motionBootstrap).toBe("ready");

    documentState.documentElement.dataset.motionBootstrap = "enabled";
    fallback?.();
    expect(documentState.documentElement.dataset.motionBootstrap).toBe("disabled");
  });
});
