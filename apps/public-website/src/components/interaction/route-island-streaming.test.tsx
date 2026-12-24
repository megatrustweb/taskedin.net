import { renderToReadableStream } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CustomCodeFrame } from "../custom-code/custom-code-frame-island.client";
import { ArticleMotion } from "../widgets/blog-detail/article-islands.client";
import {
  AntigravityBackground,
  StellarBackground,
  StoreFallingRaysLoader
} from "./background-islands.client";
import { AboutCapabilitySelector } from "./collection-islands.client";
import { FeatureDetailTourIsland } from "./feature-detail-tour-island.client";
import { SectionTableOfContents } from "./policy-toc-island.client";

// Next aliases this entry in App Router builds. Vitest otherwise resolves
// the Pages Router adapter, which cannot stream an uninitialized module.
vi.mock("next/dynamic", async () => ({
  default: (await import("next/dist/shared/lib/app-dynamic")).default
}));

describe("cold route modules without JavaScript", () => {
  it("keeps large panels, text, native links and isolated frames in the visible server stream", async () => {
    const copy = "شرح طويل ".repeat(2500);
    const stream = await renderToReadableStream(
      <main>
        <AboutCapabilitySelector
          direction="rtl"
          intensity={44}
          initialIndex={0}
          sectionMotion="interactive"
          widgetId="capabilities"
        >
          <article>{copy}</article>
          <article>Second panel</article>
        </AboutCapabilitySelector>
        <SectionTableOfContents
          label="Guide"
          headings={[{ id: "article", label: "Article title", level: 2 }]}
        />
        <ArticleMotion className="article-flow">
          <h2 id="article">Article title</h2>
          <p>{copy}</p>
        </ArticleMotion>
        <FeatureDetailTourIsland
          language="en"
          views={[{ id: "tour", label: "View", panel: <article>{copy}</article> }]}
        />
        <CustomCodeFrame
          frame={{ layout: "contained", minHeight: 160, fallbackHeight: 480, maxHeight: 1200 }}
          instanceToken="22222222-2222-4222-8222-222222222222"
          mode="public"
          source={{ kind: "url", src: "/__sandbox/custom-code/section" }}
          title="Isolated"
        />
      </main>
    );
    const html = await new Response(stream).text();
    expect(html.split(copy).length).toBe(4);
    expect(html).toContain("Second panel");
    expect(html).toContain('href="#article"');
    expect(html).toContain('sandbox="allow-scripts"');
    expect(html).not.toMatch(/allow-same-origin|<script|<template|<div hidden/);
  });

  it("retains static artwork and canvases before loading their controllers", async () => {
    const stream = await renderToReadableStream(
      <footer>
        <StellarBackground variant="stars" />
        <StellarBackground variant="gravity" />
        <AntigravityBackground />
        <StoreFallingRaysLoader intensity={44} sectionMotion="interactive" />
      </footer>
    );
    const html = await new Response(stream).text();
    expect(html.match(/data-stellar-state="static"/g)).toHaveLength(2);
    expect(html).toContain('data-antigravity-state="static"');
    expect(html).toContain('data-falling-rays-load-state="deferred"');
    expect(html.match(/<canvas/g)).toHaveLength(3);
    expect(html).not.toMatch(/<script|<template|<div hidden/);
  });
});
