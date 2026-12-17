import { expect, it } from "vitest";
import {
  createEmptyShowcaseCard,
  readShowcaseCards,
  writeShowcaseCards,
  type ShowcaseEditorValue
} from "./showcase-card-editor-state";
import {
  createEmptyFeatureHighlight,
  readFeatureHighlights,
  writeFeatureHighlights
} from "./feature-highlights-editor-state";
import { changeCardSource, choicesWithUsage } from "./feature-reference-select";
import { filterOptions } from "../searchable-select";

it("indicates other cards using a source without disabling reuse or marking manual cards", () => {
  const options = [
    { value: "manual", label: "Manual" },
    { value: "feature:f", label: "Projects", keywords: "المشروعات" },
    { value: "category:c", label: "Finance" }
  ];
  const cards = [{ featurePageId: "f" }, {}, { featureCategoryId: "c" }, {}];
  const choices = choicesWithUsage(options, cards, 0, (position) => "Used on card " + position);
  expect(choices[0]).toEqual(options[0]);
  expect(choices[1]).toEqual(options[1]);
  expect(choices[2]).toEqual({ ...options[2], badge: "Used on card 3" });
  expect(filterOptions(choices, "الْمشروعات")).toEqual([choices[1]]);
  expect(filterOptions(choices, "finan")).toEqual([choices[2]]);
  expect(choicesWithUsage(options, [...cards, { featurePageId: "f" }], 0, String)[1]?.badge).toBe(
    "5"
  );
});

const initial: ShowcaseEditorValue = { contentAr: {}, contentEn: {}, config: {}, status: "ACTIVE" };

it("switches a wheel or slider from a feature snapshot to a category to manual fields and back", () => {
  const save = (item: ReturnType<typeof createEmptyShowcaseCard>) =>
    readShowcaseCards(writeShowcaseCards(initial, [item]))[0]!;
  const linked = save({
    ...createEmptyShowcaseCard("stable"),
    featurePageId: "first",
    featurePresentationId: "saved-content"
  });
  expect(changeCardSource(linked, "feature:first", createEmptyShowcaseCard)).toBe(linked);
  const category = save({
    ...changeCardSource(linked, "category:other", createEmptyShowcaseCard),
    imageMediaId: "selected-image"
  });
  expect(category).toMatchObject({
    id: "stable",
    featureCategoryId: "other",
    imageMediaId: "selected-image"
  });
  expect(category.featurePageId).toBeUndefined();
  expect(category.featurePresentationId).toBeUndefined();
  const manual = save({
    ...changeCardSource(category, "manual", createEmptyShowcaseCard),
    title: { ar: "عنوان", en: "Title" }
  });
  expect(manual.imageMediaId).toBe("");
  expect(manual.featureCategoryId).toBeUndefined();
  expect(manual.title).toEqual({ ar: "عنوان", en: "Title" });
  const result = save(changeCardSource(manual, "feature:new", createEmptyShowcaseCard));
  expect(result).toMatchObject({ id: "stable", featurePageId: "new", title: { ar: "", en: "" } });
});

it("keeps expanding and backdrop card tone while replacing all stale destinations, media and text", () => {
  const save = (item: ReturnType<typeof createEmptyFeatureHighlight>) =>
    readFeatureHighlights(writeFeatureHighlights(initial, [item]))[0]!;
  const manual = save({
    ...createEmptyFeatureHighlight("stable"),
    tone: "purple",
    actionLink: "/previous",
    heading: { ar: "نص", en: "Copy" },
    mediaId: "image"
  });
  const category = save(changeCardSource(manual, "category:second", createEmptyFeatureHighlight));
  expect(category).toMatchObject({
    tone: "purple",
    featureCategoryId: "second",
    actionLink: "",
    heading: { ar: "", en: "" },
    mediaId: ""
  });
  const feature = save(changeCardSource(category, "feature:first", createEmptyFeatureHighlight));
  expect(feature).toMatchObject({ tone: "purple", id: "stable", featurePageId: "first" });
  expect(feature.featureCategoryId).toBeUndefined();
  const cleared = save(changeCardSource(feature, "manual", createEmptyFeatureHighlight));
  expect(cleared.featurePageId).toBeUndefined();
  expect(cleared.tone).toBe("purple");
});
