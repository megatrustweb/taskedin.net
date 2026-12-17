import { describe, expect, it } from "vitest";

import {
  moveFaqNextStepCard,
  readFaqNextStepCards,
  updateFaqNextStepDestination,
  writeFaqNextStepCards
} from "./faq-next-steps-editor-state";

const value = {
  contentAr: {
    cards: [
      {
        id: "features",
        iconKey: "grid",
        title: "استكشف المميزات",
        description: "الوصف العربي",
        actionLabel: "عرض المميزات",
        actionLink: "/features"
      }
    ]
  },
  contentEn: {
    cards: [
      {
        id: "features",
        iconKey: "grid",
        title: "Explore Features",
        description: "English description",
        actionLabel: "View features",
        actionLink: "/features"
      }
    ]
  }
};

describe("FAQ next-steps editor state", () => {
  it("pairs localized card content through a stable ID", () => {
    expect(readFaqNextStepCards(value)).toEqual([
      {
        id: "features",
        iconKey: "grid",
        title: { ar: "استكشف المميزات", en: "Explore Features" },
        description: { ar: "الوصف العربي", en: "English description" },
        actionLabel: { ar: "عرض المميزات", en: "View features" },
        actionExternalLinkKey: "",
        actionLink: "/features",
        actionPageId: ""
      }
    ]);
  });

  it("writes shared presentation fields and ordering to both languages", () => {
    const original = readFaqNextStepCards(value);
    const added = {
      ...original[0]!,
      id: "support",
      iconKey: "message",
      actionLink: "/contact-us"
    };
    const next = writeFaqNextStepCards(value, moveFaqNextStepCard([...original, added], 1, 0));

    expect(next.contentAr.cards).toEqual([
      expect.objectContaining({ id: "support", iconKey: "message", actionLink: "/contact-us" }),
      expect.objectContaining({ id: "features", title: "استكشف المميزات" })
    ]);
    expect(next.contentEn.cards).toEqual([
      expect.objectContaining({ id: "support", iconKey: "message", actionLink: "/contact-us" }),
      expect.objectContaining({ id: "features", title: "Explore Features" })
    ]);
  });

  it("synchronizes a selected Page while keeping action labels localized", () => {
    const next = updateFaqNextStepDestination(value, "features", {
      externalLinkKey: "",
      link: "",
      pageId: "page-features"
    });

    expect(next.contentAr.cards).toEqual([
      expect.objectContaining({ actionLabel: "عرض المميزات", actionPageId: "page-features" })
    ]);
    expect(next.contentEn.cards).toEqual([
      expect.objectContaining({ actionLabel: "View features", actionPageId: "page-features" })
    ]);
  });
});
