import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { nextHeaderScrollState } from "./header-motion.client";
import {
  ScrollToTopButton,
  scrollBehaviorForPreference,
  shouldShowScrollToTop
} from "./scroll-to-top.client";

describe("direction-aware shell motion", () => {
  const header = { height: 108, banner: 36 };

  it.each([header, { height: 72, banner: 0 }, { height: 148, banner: 36 }])(
    "scrolls naturally through all $height pixels and pins only the returning navigation",
    (bounds) => {
      expect(nextHeaderScrollState("top", 0, 1, bounds)).toBe("top");
      expect(nextHeaderScrollState("top", 0, 16, bounds)).toBe("top");
      expect(nextHeaderScrollState("top", 0, bounds.height - 1, bounds)).toBe("top");
      expect(nextHeaderScrollState("top", bounds.height - 1, bounds.height, bounds)).toBe("hidden");
      expect(nextHeaderScrollState("hidden", 600, bounds.height - 1, bounds)).toBe("nav");
      expect(nextHeaderScrollState("nav", bounds.height - 1, bounds.banner, bounds)).toBe("top");
    }
  );

  it("respects direction, focused wheel and transient layout changes away from the top", () => {
    expect(nextHeaderScrollState("hidden", 420, 0, header)).toBe("top");
    expect(nextHeaderScrollState("top", 0, 180, header)).toBe("hidden");
    expect(nextHeaderScrollState("hidden", 620, 580, header)).toBe("nav");
    expect(nextHeaderScrollState("nav", 580, 584, header)).toBe("nav");
    expect(nextHeaderScrollState("nav", 620, 580, header, true)).toBe("hidden");
    expect(nextHeaderScrollState("hidden", 620, 580, header, false, true)).toBe("hidden");
  });

  it("reveals the floating action after meaningful scrolling and respects reduced motion", () => {
    expect(shouldShowScrollToTop(200, 800)).toBe(false);
    expect(shouldShowScrollToTop(500, 800)).toBe(true);
    expect(scrollBehaviorForPreference(false)).toBe("smooth");
    expect(scrollBehaviorForPreference(true)).toBe("auto");
  });

  it("server-renders a hidden bilingual accessible action and tooltip", () => {
    const english = renderToStaticMarkup(<ScrollToTopButton language="en" />);
    const arabic = renderToStaticMarkup(<ScrollToTopButton language="ar" />);

    expect(english).toContain('data-visible="false"');
    expect(english).toContain('aria-label="Back to top"');
    expect(english).toContain('role="tooltip"');
    expect(arabic).toContain('aria-label="العودة إلى الأعلى"');
  });
});
