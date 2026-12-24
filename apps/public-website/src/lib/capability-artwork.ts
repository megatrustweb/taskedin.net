import { originalUploadPath } from "@taskedin/shared-types-validation/public-url-sanitizers";
import { asArray, asObject, stringFrom } from "./i18n";
import type { JsonValue, PublicFeature, PublicPage, SupportedLanguage } from "./types";

// The original home-platform-capabilities sample in the seed media manifest.
const sampleBoard =
  "/public-design/e2108327f2b2310c4fd4af5893f91a42ae19b1986a554650b22ce157fab3cb78.png";

// Older capability snapshots reused one example board for unrelated features.
// Only substitute artwork already selected for the same feature on this page.
export function capabilityArtwork(
  highlights: readonly JsonValue[],
  features: ReadonlyMap<string, PublicFeature>,
  page: PublicPage,
  language: SupportedLanguage,
  media: ReadonlyMap<string, { url: string }>
) {
  const locale = language === "ar" ? "contentAr" : "contentEn";
  const overrides = new Map<string, string>();
  const linked = highlights.flatMap((highlight) => {
    const { featurePageId, featurePresentationId } = asObject(highlight);
    const feature = features.get(stringFrom(featurePageId));
    const card = feature?.cardPresentations?.find(
      (item) => item.id === featurePresentationId && item.preset === "capabilityColumns"
    );
    if (
      !feature ||
      !card ||
      !originalUploadPath(media.get(stringFrom(card[locale].mediaId))?.url ?? "").endsWith(
        sampleBoard
      )
    )
      return [];
    return [{ feature, card }];
  });
  if (linked.length === 0) return overrides;

  const references = new Set(
    page.widgets?.flatMap((widget) => {
      if (widget.status && widget.status !== "ACTIVE") return [];
      const content = asObject(widget[locale]);
      return asArray(content.cards_grid).map((row) =>
        stringFrom(asObject(row).featurePresentationId)
      );
    })
  );
  for (const { feature, card } of linked) {
    const options = (feature.cardPresentations ?? [])
      .filter((item) => item.preset === "showcaseSlider" && references.has(item.id))
      .map((item) => item[locale]);
    const candidates =
      options.length > 1
        ? options.filter((item) => item.title && item.title === card[locale].heading)
        : options;
    const matching = candidates.length === 1 ? candidates[0] : undefined;
    const image = feature.imageMediaId || stringFrom(matching?.imageMediaId);
    if (image && media.has(image)) overrides.set(card.id, image);
  }
  return overrides;
}
