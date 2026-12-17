import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { FALLING_RAY_COUNTS } from "./store-falling-rays";
import {
  isStoreFallingRaysNearViewport,
  shouldReadStoreFallingRaysBounds,
  StoreFallingRaysLoader
} from "./store-falling-rays-loader.client";

describe("StoreFallingRaysLoader", () => {
  it("keeps the animation engine deferred in server markup", () => {
    const markup = renderToStaticMarkup(
      <StoreFallingRaysLoader intensity={52} sectionMotion="interactive" />
    );

    expect(markup).toContain('class="home-store-falling-rays"');
    expect(markup).not.toContain('class="home-store-falling-rays__loader"');
    expect(markup).toContain('data-falling-rays-load-state="deferred"');
    expect(markup).toContain('data-falling-rays-ready="false"');
    expect(markup).toContain('data-falling-rays-state="disabled"');
    expect(markup).toContain(`data-falling-rays-count="${FALLING_RAY_COUNTS.compact}"`);
  });

  it("uses the loader margin to reject stale off-screen positions", () => {
    expect(isStoreFallingRaysNearViewport({ bottom: 1180, top: 1101 }, 1000)).toBe(false);
    expect(isStoreFallingRaysNearViewport({ bottom: -101, top: -240 }, 1000)).toBe(false);
    expect(isStoreFallingRaysNearViewport({ bottom: 1100, top: 1099 }, 1000)).toBe(true);
  });

  it("uses observer entries instead of forcing an initial synchronous bounds read", () => {
    expect(shouldReadStoreFallingRaysBounds(true)).toBe(false);
    expect(shouldReadStoreFallingRaysBounds(false)).toBe(true);
  });

  it("does not pause the visible canvas or force bounds reads during page scroll", () => {
    const source = readFileSync(
      new URL("./store-falling-rays-loader.client.tsx", import.meta.url),
      "utf8"
    );

    expect(source).not.toContain('addEventListener("scroll"');
    expect(source).not.toContain('addEventListener("scrollend"');
    expect(source).not.toContain("setInViewport(false);\n      }");
  });
});
