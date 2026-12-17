import {
  managedRotatingTextAtStep,
  parseManagedRotatingText
} from "@taskedin/shared-types-validation/managed-rotating-text";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import { ManagedRotatingTextClient } from "../interaction/managed-rotating-text.client";

export function ManagedText({
  intensity = 100,
  sectionMotion = "reveal",
  text
}: Readonly<{
  intensity?: number;
  sectionMotion?: MotionSectionPreset;
  text: string;
}>) {
  const parsed = parseManagedRotatingText(text);
  if (!parsed.hasRotation && !parsed.hasHighlight) return managedRotatingTextAtStep(parsed);
  if (!parsed.hasRotation) {
    return (
      <span className="cms-managed-text" data-managed-text-mode="static">
        {parsed.segments.map((segment, index) =>
          segment.kind === "static" && segment.highlighted ? (
            <span className="cms-managed-text__highlight" key={`highlight-${index}`}>
              {segment.text}
            </span>
          ) : segment.kind === "static" ? (
            segment.text
          ) : null
        )}
      </span>
    );
  }
  return (
    <ManagedRotatingTextClient
      intensity={intensity}
      sectionMotion={sectionMotion}
      segments={parsed.segments}
    />
  );
}
