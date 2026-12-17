import type { MotionSectionPreset } from "../../lib/motion-policy";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { ManagedText } from "../ui/managed-text";

export type HeroHeadingProps = {
  description: string;
  eyebrow: string;
  headingId: string;
  intensity: number;
  sectionMotion: MotionSectionPreset;
  title: string;
};

export function HeroHeading({
  description,
  eyebrow,
  headingId,
  intensity,
  sectionMotion,
  title
}: Readonly<HeroHeadingProps>) {
  return (
    <header className="home-hero__heading">
      {eyebrow ? (
        <p className="home-hero__eyebrow">
          <ManagedText intensity={intensity} sectionMotion={sectionMotion} text={eyebrow} />
        </p>
      ) : null}
      {title ? (
        <h1 className="home-hero__headline" id={headingId}>
          <ManagedText intensity={intensity} sectionMotion={sectionMotion} text={title} />
        </h1>
      ) : null}
      {description ? (
        <FormattedManagedText
          className="home-hero__description"
          intensity={intensity}
          sectionMotion={sectionMotion}
          text={description}
        />
      ) : null}
    </header>
  );
}
