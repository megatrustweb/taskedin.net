import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  clampCustomCodeFrameHeight,
  createCustomCodeHandshakeController,
  CustomCodeFrame,
  notifyCustomCodeFrameReady
} from "./custom-code-frame.client";

const frame = {
  layout: "contained",
  minHeight: 160,
  fallbackHeight: 480,
  maxHeight: 1200
} as const;
const instanceToken = "22222222-2222-4222-8222-222222222222";

describe("CustomCodeFrame", () => {
  afterEach(() => vi.useRealTimers());

  it("renders an accessible public iframe with the exact sandbox and fallback sizing", () => {
    const markup = renderToStaticMarkup(
      <CustomCodeFrame
        frame={frame}
        instanceToken={instanceToken}
        mode="public"
        source={{
          kind: "url",
          src: `/__sandbox/custom-code/section?language=en&instance=${instanceToken}`
        }}
        title="Custom content"
      />
    );

    expect(markup).toContain('sandbox="allow-scripts"');
    expect(markup).not.toContain("allow-same-origin");
    expect(markup).not.toContain("allow-forms");
    expect(markup).toContain('title="Custom content"');
    expect(markup).toContain('loading="lazy"');
    expect(markup).toContain("height:480px");
    expect(markup).toContain("min-height:160px");
    expect(markup).toContain("max-height:1200px");
    expect(markup).toContain('scrolling="auto"');
  });

  it("renders protected preview documents eagerly without changing sandbox capability", () => {
    const markup = renderToStaticMarkup(
      <CustomCodeFrame
        diagnosticsEnabled
        frame={frame}
        instanceToken={instanceToken}
        mode="preview"
        source={{ kind: "document", srcDoc: "<!doctype html><title>Preview</title>" }}
        title="Preview content"
      />
    );

    expect(markup).toContain('sandbox="allow-scripts"');
    expect(markup).toContain('srcDoc="&lt;!doctype html&gt;');
    expect(markup).not.toContain('loading="lazy"');
  });

  it("clamps accepted heights to configured bounds", () => {
    expect(clampCustomCodeFrameHeight(100, frame)).toBe(160);
    expect(clampCustomCodeFrameHeight(641.1, frame)).toBe(642);
    expect(clampCustomCodeFrameHeight(5000, frame)).toBe(1200);
  });

  it("requests a fresh measurement and enables diagnostics through bounded parent handshakes", () => {
    const postMessage = vi.fn();

    notifyCustomCodeFrameReady({ postMessage } as unknown as Window, instanceToken, false);
    expect(postMessage).toHaveBeenCalledWith(
      { type: "taskedin:custom-code-parent-ready", instanceToken },
      "*"
    );
    expect(postMessage).toHaveBeenCalledTimes(1);

    notifyCustomCodeFrameReady({ postMessage } as unknown as Window, instanceToken, true);
    expect(postMessage).toHaveBeenLastCalledWith(
      { type: "taskedin:custom-code-diagnostics-ready", instanceToken },
      "*"
    );
    expect(postMessage).toHaveBeenCalledTimes(3);
  });

  it("clears ready timers and fails closed after an unacknowledged later load", () => {
    vi.useFakeTimers();
    const unavailable = vi.fn();
    const controller = createCustomCodeHandshakeController(unavailable, 1200);

    controller.beginLoad();
    controller.markReady();
    vi.advanceTimersByTime(600);
    controller.markReady();
    vi.advanceTimersByTime(601);
    expect(unavailable).not.toHaveBeenCalled();

    controller.beginLoad();
    vi.advanceTimersByTime(1201);
    expect(unavailable).toHaveBeenCalledOnce();

    controller.reset();
    controller.beginLoad();
    controller.dispose();
    vi.advanceTimersByTime(1201);
    expect(unavailable).toHaveBeenCalledOnce();
  });

  it("starts liveness monitoring after hydration even when the initial load event was missed", () => {
    vi.useFakeTimers();
    const unavailable = vi.fn();
    const controller = createCustomCodeHandshakeController(unavailable, 1200);

    controller.startMonitoring();
    vi.advanceTimersByTime(1201);

    expect(unavailable).toHaveBeenCalledOnce();
  });

  it("allows slow lazy loading but never extends an active heartbeat with a viewport event", () => {
    vi.useFakeTimers();
    const unavailable = vi.fn();
    const controller = createCustomCodeHandshakeController(unavailable, 1200);

    vi.advanceTimersByTime(60_000);
    controller.startMonitoring(10_000);
    vi.advanceTimersByTime(8000);
    controller.beginLoad();
    controller.markReady();
    controller.startMonitoring(10_000);
    expect(unavailable).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1201);
    expect(unavailable).toHaveBeenCalledOnce();
  });

  it("suspends heartbeat deadlines while the browser is throttling a background tab", () => {
    vi.useFakeTimers();
    const unavailable = vi.fn();
    const controller = createCustomCodeHandshakeController(unavailable, 1200);
    controller.beginLoad();
    controller.setHidden(true);
    controller.markReady();
    vi.advanceTimersByTime(60_000);
    controller.setHidden(false);
    vi.advanceTimersByTime(800);
    controller.markReady();
    expect(unavailable).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1201);
    expect(unavailable).toHaveBeenCalledOnce();
  });

  it("fails closed on a second load even when a stale ready message arrives afterward", () => {
    vi.useFakeTimers();
    const unavailable = vi.fn();
    const controller = createCustomCodeHandshakeController(unavailable, 1200);

    controller.beginLoad();
    controller.beginLoad();
    controller.markReady();
    vi.advanceTimersByTime(1201);

    expect(unavailable).toHaveBeenCalledOnce();
  });
});
