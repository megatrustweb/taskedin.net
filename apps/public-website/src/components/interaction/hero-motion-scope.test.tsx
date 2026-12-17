import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { HeroMotionScope, nextHeroMotionStopped } from "./hero-motion-scope.client";

describe("Hero motion scope", () => {
  it("keeps complete Hero content in the server-rendered static state", () => {
    const markup = renderToStaticMarkup(
      <HeroMotionScope intensity={100} language="en" sectionMotion="reveal">
        <span>Complete Hero content</span>
      </HeroMotionScope>
    );

    expect(markup).toContain("Complete Hero content");
    expect(markup).toContain('data-hero-motion-state="disabled"');
    expect(markup).toContain('aria-label="Pause Hero animation"');
    expect(markup).toContain("hidden");
  });

  it("provides localized next-action labels", () => {
    const markup = renderToStaticMarkup(
      <HeroMotionScope intensity={100} language="ar" sectionMotion="reveal">
        <span>محتوى الواجهة</span>
      </HeroMotionScope>
    );

    expect(markup).toContain('aria-label="إيقاف حركة الواجهة مؤقتًا"');
  });

  it("requires an explicit second action to resume after a stop", () => {
    expect(nextHeroMotionStopped(false)).toBe(true);
    expect(nextHeroMotionStopped(true)).toBe(false);
  });
});
