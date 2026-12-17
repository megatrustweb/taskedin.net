import { describe, expect, it } from "vitest";
import { capabilityArtwork } from "./capability-artwork";
import type { JsonObject, PublicFeature, PublicPage } from "./types";

const highlights = ["tasks", "reports"].map((id) => ({
  featurePageId: id,
  featurePresentationId: id
}));
const page: PublicPage = {
  id: "home",
  slugEn: "",
  slugAr: "",
  titleAr: "",
  titleEn: "",
  widgets: [
    {
      id: "showcase",
      ordering: 1,
      contentAr: {},
      contentEn: {
        cards_grid: ["tasks-visual", "dashboard", "reports-visual"].map(
          (featurePresentationId) => ({ featurePresentationId })
        )
      }
    }
  ]
};

function snapshot(id: string, preset: string, content: JsonObject) {
  return { id, preset, contentAr: content, contentEn: content };
}
function feature(id: string, mediaId = "shared"): PublicFeature {
  return {
    id,
    pageId: id,
    page: { ...page, id },
    iconKey: "layers",
    category: { id, nameEn: id, nameAr: id, slugEn: id, slugAr: id },
    summaryAr: "",
    summaryEn: "",
    showOnIndex: true,
    cardPresentations: [
      snapshot(id, "capabilityColumns", { mediaId, heading: id }),
      snapshot(id + "-other", "showcaseSlider", { imageMediaId: "other-page", title: id }),
      ...(id === "reports"
        ? [snapshot("dashboard", "showcaseSlider", { imageMediaId: "charts", title: "Dashboard" })]
        : []),
      snapshot(id + "-visual", "showcaseSlider", { imageMediaId: id + "-image", title: id })
    ]
  };
}
const media = new Map(
  ["tasks-image", "reports-image", "other-page", "charts"].map((id) => [id, { url: "/" + id }])
);
media.set("shared", {
  url: "/uploads/public-design/e2108327f2b2310c4fd4af5893f91a42ae19b1986a554650b22ce157fab3cb78.png"
});

describe("linked capability artwork", () => {
  const features = new Map(["tasks", "reports"].map((id) => [id, feature(id)]));
  it("uses only unambiguous matching artwork selected on the same localized page", () => {
    expect([...capabilityArtwork(highlights, features, page, "en", media)]).toEqual([
      ["tasks", "tasks-image"],
      ["reports", "reports-image"]
    ]);
    expect(capabilityArtwork(highlights, features, page, "ar", media).size).toBe(0);
    expect(capabilityArtwork(highlights, features, page, "en", new Map()).size).toBe(0);
  });

  it("respects CMS edits independently, even when two cards intentionally share artwork", () => {
    const customized = new Map(features).set("reports", feature("reports", "chosen"));
    expect([...capabilityArtwork(highlights, customized, page, "en", media)]).toEqual([
      ["tasks", "tasks-image"]
    ]);
    const edited = new Map(media).set("shared", { url: "/uploads/media/custom.png" });
    expect(capabilityArtwork(highlights, features, page, "en", edited).size).toBe(0);
  });
});
