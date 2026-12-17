import { describe, expect, it } from "vitest";

import { defaultHomeFaqsPerColumn, resolveHomeFaqColumns } from "./home-faq-selection";

const faqIds = Array.from({ length: 14 }, (_, index) => `faq-${index + 1}`);

describe("resolveHomeFaqColumns", () => {
  it("uses the first ten FAQs as a backwards-compatible five-by-five default", () => {
    expect(resolveHomeFaqColumns(faqIds, {})).toEqual({
      columnOneIds: faqIds.slice(0, defaultHomeFaqsPerColumn),
      columnTwoIds: faqIds.slice(defaultHomeFaqsPerColumn, 10)
    });
  });

  it("preserves explicit per-column order and removes unavailable or duplicate IDs", () => {
    expect(
      resolveHomeFaqColumns(faqIds, {
        faqColumnOneIds: ["faq-4", "faq-2", "missing", "faq-4"],
        faqColumnTwoIds: ["faq-2", "faq-9", "faq-1"]
      })
    ).toEqual({
      columnOneIds: ["faq-4", "faq-2"],
      columnTwoIds: ["faq-9", "faq-1"]
    });
  });

  it("keeps the legacy fallback when both configured columns are empty", () => {
    expect(resolveHomeFaqColumns(faqIds, { faqColumnOneIds: [], faqColumnTwoIds: [] })).toEqual({
      columnOneIds: faqIds.slice(0, defaultHomeFaqsPerColumn),
      columnTwoIds: faqIds.slice(defaultHomeFaqsPerColumn, 10)
    });
  });
});
