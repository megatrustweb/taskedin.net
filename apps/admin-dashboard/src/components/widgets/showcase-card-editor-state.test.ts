import { describe, expect, it } from "vitest";

import {
  createEmptyShowcaseCard,
  moveShowcaseCard,
  readFeaturesWheelTerminalCard,
  readShowcaseCards,
  updateShowcaseCardDestination,
  writeFeaturesWheelTerminalCard,
  writeShowcaseCards,
  type ShowcaseEditorValue
} from "./showcase-card-editor-state";

const value: ShowcaseEditorValue = {
  config: { presentation: { preset: "showcaseSlider" } },
  contentAr: {
    cards_grid: [
      {
        description: "الوصف الثاني",
        id: "second",
        imageMediaId: "image-two",
        link: "/features/two",
        title: "الثاني"
      },
      {
        description: "الوصف الأول",
        iconMediaId: "icon-one",
        id: "first",
        title: "الأول"
      }
    ],
    title: "العنوان"
  },
  contentEn: {
    cards_grid: [
      {
        description: "First description",
        iconMediaId: "icon-one",
        id: "first",
        link: "/features/one",
        title: "First"
      },
      {
        description: "Second description",
        id: "second",
        imageMediaId: "image-two",
        title: "Second"
      }
    ],
    title: "Title"
  },
  status: "ACTIVE" as const
};

describe("showcase card editor state", () => {
  it("round-trips a category override and a feature snapshot independently of manual copy", () => {
    const category = { id: "category-card", featureCategoryId: "category", imageMediaId: "image" };
    const feature = { id: "feature-card", featurePageId: "page", featurePresentationId: "artwork" };
    const empty = createEmptyShowcaseCard("manual");
    const state = writeShowcaseCards(value, [
      { ...empty, ...category },
      { ...empty, ...feature },
      empty
    ]);
    for (const locale of [state.contentAr, state.contentEn]) {
      expect(locale.cards_grid).toEqual([
        category,
        feature,
        { id: empty.id, title: "", description: "" }
      ]);
    }
    const cards = readShowcaseCards(state);
    expect(cards[0]).toMatchObject(category);
    expect(cards[1]).toMatchObject(feature);
    expect(writeShowcaseCards(state, cards)).toEqual(state);
  });

  it("pairs independently authored card translations by stable ID", () => {
    expect(readShowcaseCards(value)).toEqual([
      {
        description: { ar: "الوصف الأول", en: "First description" },
        iconMediaId: "icon-one",
        id: "first",
        imageMediaId: "",
        ctaLabel: { ar: "", en: "" },
        ctaPageId: "",
        externalLinkKey: "",
        link: "/features/one",
        openInNewTab: false,
        title: { ar: "الأول", en: "First" }
      },
      {
        description: { ar: "الوصف الثاني", en: "Second description" },
        iconMediaId: "",
        id: "second",
        imageMediaId: "image-two",
        ctaLabel: { ar: "", en: "" },
        ctaPageId: "",
        externalLinkKey: "",
        link: "/features/two",
        openInNewTab: false,
        title: { ar: "الثاني", en: "Second" }
      }
    ]);
  });

  it("writes shared media/link fields to both languages without replacing section content", () => {
    const cards = readShowcaseCards(value);
    cards[0] = {
      ...cards[0],
      iconMediaId: "replacement-icon",
      imageMediaId: "replacement-image",
      link: "/features/replacement",
      openInNewTab: true,
      title: { ar: "عنوان مستقل", en: "Independent title" }
    };

    const next = writeShowcaseCards(value, cards);

    expect(next.contentAr.title).toBe("العنوان");
    expect(next.contentEn.title).toBe("Title");
    for (const language of [next.contentAr, next.contentEn]) {
      expect(language.cards_grid).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            iconMediaId: "replacement-icon",
            imageMediaId: "replacement-image",
            link: "/features/replacement",
            openInNewTab: true
          })
        ])
      );
    }
    expect((next.contentAr.cards_grid as Array<{ title: string }>)[0]?.title).toBe("عنوان مستقل");
    expect((next.contentEn.cards_grid as Array<{ title: string }>)[0]?.title).toBe(
      "Independent title"
    );
  });

  it("adds and reorders one synchronized card sequence", () => {
    const cards = [...readShowcaseCards(value), createEmptyShowcaseCard("third")];
    const reordered = moveShowcaseCard(cards, 2, 0);
    const next = writeShowcaseCards(value, reordered);

    expect(reordered.map((card) => card.id)).toEqual(["third", "first", "second"]);
    expect((next.contentAr.cards_grid as Array<{ id: string }>).map((card) => card.id)).toEqual([
      "third",
      "first",
      "second"
    ]);
    expect((next.contentEn.cards_grid as Array<{ id: string }>).map((card) => card.id)).toEqual([
      "third",
      "first",
      "second"
    ]);
  });

  it("preserves independently authored carousel labels while editing shared cards", () => {
    const localizedValue = {
      ...value,
      contentAr: {
        ...value.contentAr,
        autoplayStopLabel: "إيقاف الحركة",
        carouselLabel: "قدرات تاسكد إن"
      },
      contentEn: {
        ...value.contentEn,
        autoplayStopLabel: "Pause animation",
        carouselLabel: "Taskedin capabilities"
      }
    };

    const next = writeShowcaseCards(localizedValue, readShowcaseCards(localizedValue));

    expect(next.contentAr).toEqual(
      expect.objectContaining({
        autoplayStopLabel: "إيقاف الحركة",
        carouselLabel: "قدرات تاسكد إن"
      })
    );
    expect(next.contentEn).toEqual(
      expect.objectContaining({
        autoplayStopLabel: "Pause animation",
        carouselLabel: "Taskedin capabilities"
      })
    );
  });

  it("updates one card destination in both languages without changing localized labels", () => {
    const localized = {
      ...value,
      contentAr: {
        ...value.contentAr,
        cards_grid: (value.contentAr.cards_grid as Array<Record<string, unknown>>).map((card) => ({
          ...card,
          ctaLabel: "عرض الميزة"
        }))
      },
      contentEn: {
        ...value.contentEn,
        cards_grid: (value.contentEn.cards_grid as Array<Record<string, unknown>>).map((card) => ({
          ...card,
          ctaLabel: "View feature"
        }))
      }
    };

    const next = updateShowcaseCardDestination(localized, "first", {
      externalLinkKey: "",
      link: "",
      pageId: "page-features"
    });

    for (const content of [next.contentAr, next.contentEn]) {
      expect(content.cards_grid).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ ctaPageId: "page-features", id: "first" })
        ])
      );
    }
    expect((next.contentAr.cards_grid as Array<Record<string, unknown>>)[0]?.ctaLabel).toBe(
      "عرض الميزة"
    );
    expect((next.contentEn.cards_grid as Array<Record<string, unknown>>)[0]?.ctaLabel).toBe(
      "View feature"
    );
  });

  it("keeps the V2 terminal card localized and its destination synchronized", () => {
    const terminalValue: ShowcaseEditorValue = {
      ...value,
      config: {
        presentation: { preset: "featuresWheelV2" },
        showTerminalCard: true
      },
      contentAr: {
        ...value.contentAr,
        terminalCard: {
          ctaLabel: "عرض كل المميزات",
          link: "/features",
          title: "استكشف جميع مميزات Taskedin",
          wheelLabel: "كل المميزات"
        }
      },
      contentEn: {
        ...value.contentEn,
        terminalCard: {
          ctaLabel: "See all features",
          link: "/features",
          title: "Explore all Taskedin features",
          wheelLabel: "All features"
        }
      }
    };

    const terminal = readFeaturesWheelTerminalCard(terminalValue);
    expect(terminal).toMatchObject({
      ctaLabel: { ar: "عرض كل المميزات", en: "See all features" },
      link: "/features",
      title: {
        ar: "استكشف جميع مميزات Taskedin",
        en: "Explore all Taskedin features"
      },
      wheelLabel: { ar: "كل المميزات", en: "All features" }
    });

    const next = writeFeaturesWheelTerminalCard(terminalValue, {
      ...terminal,
      ctaPageId: "page-features",
      link: "",
      openInNewTab: true,
      title: { ...terminal.title, en: "See every Taskedin capability" }
    });

    expect(next.contentAr.terminalCard).toEqual(
      expect.objectContaining({
        ctaPageId: "page-features",
        openInNewTab: true,
        title: "استكشف جميع مميزات Taskedin"
      })
    );
    expect(next.contentEn.terminalCard).toEqual(
      expect.objectContaining({
        ctaPageId: "page-features",
        openInNewTab: true,
        title: "See every Taskedin capability"
      })
    );
  });
});
