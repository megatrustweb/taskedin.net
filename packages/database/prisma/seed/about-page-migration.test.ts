import { describe, expect, it } from "vitest";

import {
  isLegacyAboutPlaceholderComposition,
  type AboutPageWidgetCandidate
} from "./about-page-migration.ts";

const legacy: AboutPageWidgetCandidate[] = [
  {
    contentEn: {
      title: "About",
      description: "Local development placeholder. TBD - to be provided by client."
    },
    key: "inner_hero",
    ordering: 0
  },
  {
    contentEn: { html: "<p>Local development placeholder. TBD - to be provided by client.</p>" },
    key: "rich_text",
    ordering: 1
  },
  {
    contentEn: { title: "Start locally", primaryCtaLabel: "Placeholder CTA" },
    key: "cta_banner",
    ordering: 2
  }
];

describe("legacy About page seed migration", () => {
  it("recognizes only the exact three-widget starter placeholder", () => {
    expect(isLegacyAboutPlaceholderComposition(legacy)).toBe(true);
    expect(isLegacyAboutPlaceholderComposition([...legacy].reverse())).toBe(true);
  });

  it("does not replace independently managed About content", () => {
    expect(
      isLegacyAboutPlaceholderComposition([
        { ...legacy[0]!, contentEn: { ...legacy[0]!.contentEn, title: "Our company" } },
        legacy[1]!,
        legacy[2]!
      ])
    ).toBe(false);
    expect(isLegacyAboutPlaceholderComposition(legacy.slice(0, 2))).toBe(false);
  });

  it("does not reapply after the ten-section composition exists", () => {
    expect(
      isLegacyAboutPlaceholderComposition(
        Array.from({ length: 10 }, (_, ordering) => ({
          contentEn: { title: `Section ${ordering + 1}` },
          key: ordering === 0 ? "inner_hero" : "cards_grid",
          ordering
        }))
      )
    ).toBe(false);
  });
});
