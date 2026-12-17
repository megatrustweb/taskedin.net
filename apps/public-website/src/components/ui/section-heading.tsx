import { parseManagedRotatingText } from "@taskedin/shared-types-validation/managed-rotating-text";
import type { ElementType } from "react";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import { FormattedManagedText } from "./formatted-managed-text";
import { ManagedText } from "./managed-text";

export const publicHeadingLevels = [1, 2, 3, 4, 5, 6] as const;
export type PublicHeadingLevel = (typeof publicHeadingLevels)[number];

const headingTags: Record<PublicHeadingLevel, ElementType> = {
  1: "h1",
  2: "h2",
  3: "h3",
  4: "h4",
  5: "h5",
  6: "h6"
};

function optionalText(value: string | null | undefined) {
  const text = value?.trim();
  return text || null;
}

export function SectionHeading({
  accentText,
  description,
  eyebrow,
  id,
  intensity = 100,
  level = 2,
  sectionMotion = "reveal",
  title
}: Readonly<{
  description?: string | null;
  accentText?: string | null;
  eyebrow?: string | null;
  id?: string;
  intensity?: number;
  level?: PublicHeadingLevel;
  sectionMotion?: MotionSectionPreset;
  title: string;
}>) {
  const safeLevel = publicHeadingLevels.includes(level) ? level : 2;
  const Heading = headingTags[safeLevel];
  const safeTitle = optionalText(title);
  const safeEyebrow = optionalText(eyebrow);
  const safeDescription = optionalText(description);
  const safeAccentText = optionalText(accentText);
  if (!safeTitle) return null;
  const parsedTitle = parseManagedRotatingText(safeTitle);
  const titleHasManagedSyntax = parsedTitle.hasHighlight || parsedTitle.hasRotation;
  const titleContent =
    !titleHasManagedSyntax && safeAccentText && safeTitle.includes(safeAccentText) ? (
      <>
        {safeTitle.slice(0, safeTitle.indexOf(safeAccentText))}
        <span className="cms-section-heading__accent">{safeAccentText}</span>
        {safeTitle.slice(safeTitle.indexOf(safeAccentText) + safeAccentText.length)}
      </>
    ) : (
      <ManagedText intensity={intensity} sectionMotion={sectionMotion} text={safeTitle} />
    );

  return (
    <header className="cms-section-heading">
      {safeEyebrow ? (
        <p className="cms-section-heading__eyebrow">
          <ManagedText intensity={intensity} sectionMotion={sectionMotion} text={safeEyebrow} />
        </p>
      ) : null}
      <Heading id={id}>{titleContent}</Heading>
      {safeDescription ? (
        <FormattedManagedText
          className="cms-section-heading__description"
          intensity={intensity}
          sectionMotion={sectionMotion}
          text={safeDescription}
        />
      ) : null}
    </header>
  );
}
