import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { SmoothScrollController } from "./smooth-scroll-controller.client";

describe("SmoothScrollController progressive enhancement", () => {
  it("server-renders only an inert marker before browser enhancement", () => {
    const html = renderToStaticMarkup(<SmoothScrollController />);

    expect(html).toContain('data-smooth-scroll-controller="balanced"');
    expect(html).toContain("hidden");
    expect(html).not.toContain("tabindex");
  });
});
