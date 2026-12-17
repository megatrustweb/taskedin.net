import { describe, expect, it } from "vitest";

import {
  addHomeFaq,
  defaultHomeFaqColumns,
  moveHomeFaq,
  normalizeHomeFaqColumns,
  removeHomeFaq,
  transferHomeFaq
} from "./home-faq-selection-state";

const faqs = Array.from({ length: 14 }, (_, index) => ({ id: `faq-${index + 1}` }));

describe("Home FAQ selection state", () => {
  it("builds a five-by-five default and normalizes duplicates across columns", () => {
    expect(defaultHomeFaqColumns(faqs)).toEqual({
      columnOneIds: faqs.slice(0, 5).map(({ id }) => id),
      columnTwoIds: faqs.slice(5, 10).map(({ id }) => id)
    });
    expect(
      normalizeHomeFaqColumns(
        {
          columnOneIds: ["faq-4", "faq-2", "faq-4", "missing"],
          columnTwoIds: ["faq-2", "faq-9"]
        },
        faqs
      )
    ).toEqual({ columnOneIds: ["faq-4", "faq-2"], columnTwoIds: ["faq-9"] });
  });

  it("adds, reorders, transfers, and removes FAQs while preserving column order", () => {
    let columns = { columnOneIds: ["faq-1", "faq-2"], columnTwoIds: ["faq-7"] };
    columns = addHomeFaq(columns, "columnOneIds", "faq-3");
    columns = moveHomeFaq(columns, "columnOneIds", 2, 0);
    columns = transferHomeFaq(columns, "columnOneIds", "faq-2");
    columns = removeHomeFaq(columns, "columnTwoIds", "faq-7");

    expect(columns).toEqual({
      columnOneIds: ["faq-3", "faq-1"],
      columnTwoIds: ["faq-2"]
    });
  });
});
