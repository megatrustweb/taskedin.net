import { describe, expect, it } from "vitest";
import { readingHeading } from "./reading-heading";

const headings = (...positions: number[]) =>
  positions.map((top, index) => ({
    id: "section-" + index,
    getBoundingClientRect: () => ({ top })
  }));

describe("article reading position", () => {
  it("retains an early native target when hydration clears the URL fragment", () => {
    const items = headings(-62, 216, 405).map((entry, index) => ({
      ...entry,
      matches: (selector: string) => selector === ":target" && index === 1
    }));
    expect(readingHeading(items, 844, "", false)).toBe("section-1");
    expect(readingHeading(items, 844, "#section-2", false)).toBe("section-0");
    expect(readingHeading(items.slice(0, 1), 844, "", false)).toBe("section-0");
  });
  it("tracks a tapped heading at the native padding plus margin offset", () => {
    expect(readingHeading(headings(-95, 216, 420), 844, "#section-1", false)).toBe("section-1");
    expect(readingHeading(headings(-95, 231.5, 420), 823, "#section-1", false)).toBe("section-1");
    expect(readingHeading(headings(-95, 252, 450), 844, "#section-1", false)).toBe("section-0");
  });
  it("keeps the active section when the following heading is also visible", () => {
    expect(readingHeading(headings(-166, 121, 260), 940, "#section-1", false)).toBe("section-1");
    expect(readingHeading(headings(-224, 62, 201), 940, "#section-2", true)).toBe("section-2");
    expect(readingHeading(headings(-224, 62, 201), 940, "#section-1", true)).toBe("section-1");
    expect(readingHeading(headings(-224, 62, 201), 940, "#section-1", false)).toBe("section-1");
  });
  it("tracks upward scrolling independently of a stale hash", () => {
    expect(readingHeading(headings(109, 370, 551), 780, "#section-2", false)).toBe("section-0");
    expect(readingHeading(headings(300, 660), 510, "", false)).toBe("section-0");
    expect(readingHeading(headings(-190, 65, 350), 850, "", true)).toBe("section-2");
  });
});
