import type { PublicThemeConfig } from "@taskedin/shared-types-validation";
import { publicBackgroundPresets } from "@taskedin/shared-types-validation/public-theme-values";

import { MagneticBackgroundDecoration } from "./magnetic-background-decoration.client";

export type BackgroundDecorationPreset = PublicThemeConfig["backgroundPresets"]["section"];

function safePreset(preset: BackgroundDecorationPreset) {
  return publicBackgroundPresets.includes(preset) ? preset : "none";
}

export function BackgroundDecoration({
  interaction = "static",
  preset
}: Readonly<{
  interaction?: "magneticPointer" | "static";
  preset: BackgroundDecorationPreset;
}>) {
  const selectedPreset = safePreset(preset);
  if (selectedPreset === "none") return null;

  const shapeCount =
    selectedPreset === "brand"
      ? 0
      : selectedPreset === "floatingShapes"
        ? 3
        : selectedPreset === "gradientGlow"
          ? 2
          : 1;

  if (interaction === "magneticPointer") {
    return <MagneticBackgroundDecoration preset={selectedPreset} shapeCount={shapeCount} />;
  }

  return (
    <div aria-hidden="true" className="background-decoration" data-decoration={selectedPreset}>
      {Array.from({ length: shapeCount }, (_, index) => (
        <span className="background-decoration__shape" key={index} />
      ))}
    </div>
  );
}
