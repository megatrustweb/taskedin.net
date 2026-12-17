import { describe, expect, it } from "vitest";

import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import {
  moveFeatureDetailItem,
  readFeatureDetailEditorState,
  writeFeatureDetailEditorState
} from "./feature-detail-widget-editor-state";

const mediaValue: WidgetEditorValue = {
  config: {
    presentation: { widgetKey: "media_gallery", preset: "featureDetailMedia" },
    featureDetail: {},
    preservedConfig: true
  },
  contentAr: {
    mediaItems: [
      {
        id: "second",
        title: "الثاني",
        description: "الوصف الثاني",
        mediaId: "media-second"
      },
      {
        id: "first",
        title: "الأول",
        description: "الوصف الأول",
        mediaId: "media-first",
        actionLabel: "افتح",
        actionPageId: "page-first",
        openInNewTab: false
      }
    ],
    preservedAr: "يبقى"
  },
  contentEn: {
    mediaItems: [
      {
        id: "first",
        title: "First",
        description: "First description",
        mediaId: "media-first",
        actionLabel: "Open",
        actionPageId: "page-first",
        openInNewTab: false,
        preserved: "kept"
      },
      {
        id: "second",
        title: "Second",
        description: "Second description",
        mediaId: "media-second"
      },
      {
        id: "third",
        title: "Third",
        description: "Third description",
        mediaId: "media-third"
      }
    ],
    preservedEn: "stays"
  },
  status: "ACTIVE"
};

describe("Feature Detail editor state", () => {
  it("pairs fixed-count localized media items while sharing media and destinations", () => {
    const state = readFeatureDetailEditorState(mediaValue, "featureDetailMedia");

    expect(state.items).toHaveLength(3);
    expect(state.items[0]).toMatchObject({
      id: "first",
      title: { ar: "الأول", en: "First" },
      description: { ar: "الوصف الأول", en: "First description" },
      mediaId: "media-first",
      actionLabel: { ar: "افتح", en: "Open" },
      actionPageId: "page-first",
      openInNewTab: false
    });
    expect(state.items[2]).toMatchObject({ id: "third", mediaId: "media-third" });
  });

  it("writes localized copy independently and structural fields identically", () => {
    const state = readFeatureDetailEditorState(mediaValue, "featureDetailMedia");
    const first = state.items[0]!;
    const next = writeFeatureDetailEditorState(mediaValue, "featureDetailMedia", {
      ...state,
      items: [
        {
          ...first,
          title: { ...first.title, en: "Updated English only" },
          mediaId: "media-updated",
          actionExternalLinkKey: "free_trial",
          actionPageId: "",
          openInNewTab: true
        },
        ...state.items.slice(1)
      ]
    });
    const arabic = next.contentAr.mediaItems as Array<Record<string, unknown>>;
    const english = next.contentEn.mediaItems as Array<Record<string, unknown>>;

    expect(arabic[0]).toMatchObject({
      title: "الأول",
      mediaId: "media-updated",
      actionExternalLinkKey: "free_trial",
      openInNewTab: true
    });
    expect(english[0]).toMatchObject({
      title: "Updated English only",
      mediaId: "media-updated",
      actionExternalLinkKey: "free_trial",
      openInNewTab: true,
      preserved: "kept"
    });
    expect(arabic[0]).not.toHaveProperty("actionPageId");
    expect(next.contentAr.preservedAr).toBe("يبقى");
    expect(next.contentEn.preservedEn).toBe("stays");
    expect(next.config.preservedConfig).toBe(true);
  });

  it("keeps benefits and team use cases as two synchronized six-item groups", () => {
    const localizedItems = (language: "ar" | "en", prefix: string) =>
      Array.from({ length: 6 }, (_, index) => ({
        id: `${prefix}-${index + 1}`,
        iconKey: "layers",
        title: `${language}-${prefix}-${index + 1}`,
        description: `${language}-description-${index + 1}`
      }));
    const value: WidgetEditorValue = {
      config: { featureDetail: {} },
      contentAr: {
        benefits: localizedItems("ar", "benefit"),
        teamUseCases: localizedItems("ar", "team")
      },
      contentEn: {
        benefits: localizedItems("en", "benefit"),
        teamUseCases: localizedItems("en", "team")
      },
      status: "ACTIVE"
    };

    const state = readFeatureDetailEditorState(value, "featureDetailBenefits");
    expect(state.items).toHaveLength(6);
    expect(state.secondaryItems).toHaveLength(6);
    expect(state.secondaryItems[0]?.title).toEqual({ ar: "ar-team-1", en: "en-team-1" });
  });

  it("reads and writes exactly four ordered unique related Feature Page IDs", () => {
    const value: WidgetEditorValue = {
      config: {
        featureDetail: {
          relatedFeaturePageIds: ["one", "two", "three", "four"]
        }
      },
      contentAr: {},
      contentEn: {},
      status: "ACTIVE"
    };
    const state = readFeatureDetailEditorState(value, "featureDetailRelated");
    const next = writeFeatureDetailEditorState(value, "featureDetailRelated", {
      ...state,
      relatedFeaturePageIds: ["four", "three", "two", "one"]
    });

    expect(state.relatedFeaturePageIds).toEqual(["one", "two", "three", "four"]);
    expect(next.config.featureDetail).toEqual({
      relatedFeaturePageIds: ["four", "three", "two", "one"]
    });
  });

  it("bounds fixed-item reordering without mutating the source", () => {
    const items = readFeatureDetailEditorState(mediaValue, "featureDetailMedia").items;

    expect(moveFeatureDetailItem(items, 0, 2).map(({ id }) => id)).toEqual([
      "second",
      "third",
      "first"
    ]);
    expect(moveFeatureDetailItem(items, -1, 2)).toEqual(items);
    expect(items.map(({ id }) => id)).toEqual(["first", "second", "third"]);
  });
});
