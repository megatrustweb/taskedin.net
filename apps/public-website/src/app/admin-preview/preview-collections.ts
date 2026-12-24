import { getBlockMetadata } from "@taskedin/shared-types-validation";
import {
  publicCollectionKeys,
  requirementForWidgetKey,
  type PublicCollectionKey
} from "../../lib/public-collection-requirements";
import { isIsolatedPublicWidgetKey, isPublicWidgetKey } from "../../lib/widget-registry";

export function previewCollections(block?: string | string[]): ReadonlySet<PublicCollectionKey> {
  // Pages and Templates may receive new sections without reloading the frame.
  if (typeof block !== "string" || !getBlockMetadata(block)) return new Set(publicCollectionKeys);

  const [purpose, renderer, preset] = block.split(".");
  if (isIsolatedPublicWidgetKey(renderer)) return new Set();
  if (!isPublicWidgetKey(renderer)) return new Set(publicCollectionKeys);
  const collections = new Set<PublicCollectionKey>();
  if (purpose === "blog_post") collections.add("blog");
  // Edits can introduce feature links after the initial render in either language.
  if (
    renderer === "cards_grid" &&
    (preset === "showcaseSlider" || preset === "featuresWheelV2" || preset === "aboutCapabilities")
  ) {
    collections.add("features");
  }
  const requirement = requirementForWidgetKey(renderer);
  if (requirement) collections.add(requirement);
  return collections;
}
