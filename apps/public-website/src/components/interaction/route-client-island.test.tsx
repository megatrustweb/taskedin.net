import * as React from "react";
import { renderToReadableStream, renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createRouteClientIsland } from "./route-client-island";

vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof React>();
  return { ...react, use: vi.fn(react.use) };
});

const Section = ({ label }: { label: string }) => <button>{label}</button>;

describe("route interaction discovery", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.mocked(React.use).mockClear();
  });

  it("matches only server-rendered islands and shares the warm import with render", async () => {
    const load = vi.fn(async () => Section);
    const unused = vi.fn(async () => Section);
    vi.stubGlobal("document", {
      querySelector: (selector: string) => (selector === ".shown" ? {} : null)
    });
    const island = createRouteClientIsland(load, { initialMarker: ".shown" });
    createRouteClientIsland(unused, { initialMarker: ".absent" });
    expect(load).toHaveBeenCalledOnce();
    expect(unused).not.toHaveBeenCalled();
    await island.preload();
    const Component = island.Component;
    expect(renderToStaticMarkup(<Component label="المميزات" />)).toBe("<button>المميزات</button>");
    expect(load).toHaveBeenCalledOnce();
  });

  it("does not eagerly import on the server and retries failed speculative requests", async () => {
    const load = vi.fn(async () => Section).mockRejectedValueOnce(new Error("network"));
    createRouteClientIsland(load, { initialMarker: ".shown" });
    expect(load).not.toHaveBeenCalled();
    vi.stubGlobal("document", { querySelector: () => ({}) });
    const island = createRouteClientIsland(load, { initialMarker: ".shown" });
    await island.preload();
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("keeps footer artwork deferred during both discovery and initial rendering on inner pages", () => {
    vi.stubGlobal("window", { location: { hash: "" } });
    vi.stubGlobal("IntersectionObserver", class {});
    vi.stubGlobal("document", {
      querySelector: (selector: string) =>
        selector === ".site-main" || selector === "[data-stellar-background]" ? {} : null
    });
    const load = vi.fn(async () => Section);
    const { Component } = createRouteClientIsland(load, {
      initialMarker: "[data-stellar-background]",
      hydration: "on-approach",
      approachScope: "public"
    });
    expect(load).not.toHaveBeenCalled();
    renderToStaticMarkup(<Component label="Stars" />);
    expect(load).not.toHaveBeenCalled();
  });

  it("keeps the shared retry for an offscreen island without starting it on discovery", async () => {
    vi.stubGlobal("document", {
      querySelector: (selector: string) => (selector.includes("data-admin-preview") ? null : {})
    });
    vi.stubGlobal("window", { location: { hash: "" }, scrollY: 0 });
    vi.stubGlobal("IntersectionObserver", class {});
    const load = vi.fn(async () => Section).mockRejectedValueOnce(new Error("network"));
    const island = createRouteClientIsland(load, {
      initialMarker: ".offscreen",
      hydration: "on-approach"
    });
    expect(load).not.toHaveBeenCalled();
    await Promise.all([island.preload(), island.preload()]);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it("checks again at mount if parsing had not reached the section at module evaluation", () => {
    let arrived = false;
    vi.stubGlobal("document", {
      querySelector: (selector: string) =>
        arrived && !selector.includes("data-admin-preview") ? {} : null
    });
    vi.stubGlobal("window", { location: { hash: "" } });
    vi.stubGlobal("IntersectionObserver", class {});
    const load = vi.fn(async () => Section);
    const { Component } = createRouteClientIsland(load, {
      initialMarker: ".below-fold",
      hydration: "on-approach"
    });
    arrived = true;
    renderToStaticMarkup(<Component label="Offscreen" />);
    expect(load).not.toHaveBeenCalled();
  });

  it.each([
    ["independent", false],
    ["independent", true],
    ["on-approach", false],
    ["on-approach", true]
  ] as const)(
    "replays the same suspended %s import with initial markup = %s",
    async (hydration, present) => {
      vi.stubGlobal("document", { querySelector: () => (present ? {} : null) });
      const read = vi.mocked(React.use);
      const load = vi.fn(async () => Section);
      const { Component } = createRouteClientIsland(load, {
        initialMarker: ".section",
        hydration
      });
      const stream = await renderToReadableStream(<Component label="Features" />);
      const html = await new Response(stream).text();
      expect(html).toContain("<button>Features</button>");
      expect(load).toHaveBeenCalledOnce();
      expect(read.mock.calls.length).toBeGreaterThan(1);
      expect(new Set(read.mock.calls.map(([request]) => request)).size).toBe(1);
    }
  );

  it.each(["independent", "on-approach"] as const)(
    "streams a single complete %s island before scripts, even on a cold server",
    async (hydration) => {
      const load = vi.fn(async () => Section);
      const { Component } = createRouteClientIsland(load, { initialMarker: ".section", hydration });
      const stream = await renderToReadableStream(<Component label="الخدمات" />);
      const html = await new Response(stream).text();
      expect(html.match(/<button>الخدمات<\/button>/g)).toHaveLength(1);
      expect(html).not.toMatch(/<template|<script|hidden/);
      expect(load).toHaveBeenCalledOnce();
    }
  );
});
