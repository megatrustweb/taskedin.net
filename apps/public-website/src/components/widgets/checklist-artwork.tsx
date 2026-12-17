import {
  blockBackgroundDefault,
  type SectionDecoration
} from "@taskedin/shared-types-validation/section-background";
import { StellarBackground } from "../interaction/stellar-background.client";
import { SectionLayer } from "../ui/section-background";

const original = blockBackgroundDefault("home.benefits.mediaSplit").decorations!;
const particles = original.find(({ kind }) => kind === "gravity")!;

// Preserve the native canvas and motion settings when a neighboring layer
// is edited or moved. Explicitly clearing the artwork still removes both.
export function ChecklistArtwork({
  intensity,
  layers = original
}: Readonly<{ intensity: number; layers?: SectionDecoration[] }>) {
  if (!layers.length) return null;
  return (
    <div aria-hidden="true" className="section-art">
      {layers.map((layer) =>
        layer.kind === "gravity" &&
        layer.animated &&
        layer.opacity === particles.opacity &&
        layer.color === particles.color &&
        layer.scale === particles.scale ? (
          <StellarBackground key={layer.kind} intensity={intensity} variant="gravity" />
        ) : (
          <SectionLayer key={layer.kind} layer={layer} />
        )
      )}
    </div>
  );
}
