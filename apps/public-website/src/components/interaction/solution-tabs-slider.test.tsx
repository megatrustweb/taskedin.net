import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { SolutionTabsSlider } from "./solution-tabs-slider.client";

function markup(enhanced: boolean, length = 2, loop = true) {
  return renderToStaticMarkup(
    <SolutionTabsSlider
      activeSlide={0}
      direction="rtl"
      enhanced={enhanced}
      item={{
        content: null,
        id: "example",
        label: "مثال",
        slides: Array.from({ length }, (_, i) => ({ id: String(i), label: "", media: null })),
        tone: "teal"
      }}
      loop={loop}
      onHold={vi.fn()}
      onKeyDown={vi.fn()}
      previousSlide={null}
      selectSlide={vi.fn()}
      slideMotion="next"
      sliderLabels={{ carousel: "الصور", next: "التالي", previous: "السابق", slide: "صورة" }}
      tabIndex={0}
    />
  );
}

describe("Solution slider keyboard access", () => {
  it("makes the native scrolling list the only tab stop before hydration", () => {
    const html = markup(false);
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    expect(html).toMatch(/<div[^>]*role="list"[^>]*tabindex="0"/);
    expect(markup(false, 1)).not.toContain('tabindex="0"');
  });

  it("disables the previous arrow at the start of a finite slideshow", () => {
    expect(markup(true, 2, false).match(/disabled=""/g)).toHaveLength(1);
    expect(markup(true)).not.toContain('disabled=""');
  });
  it("uses the region keyboard controls once the slider is interactive", () => {
    const html = markup(true);
    expect(html.match(/tabindex="0"/g)).toHaveLength(1);
    expect(html).toMatch(/<div[^>]*role="region"[^>]*tabindex="0"/);
    expect(html).toMatch(/<div[^>]*role="list"[^>]*tabindex="-1"/);
  });
});
