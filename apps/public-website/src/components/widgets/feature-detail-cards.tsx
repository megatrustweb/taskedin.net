import type {
  PublicFeatureDetailBenefitsContent,
  PublicFeatureDetailProblemContent,
  PublicFeatureDetailProcessContent
} from "@taskedin/shared-types-validation";

import { PointerGlowGrid } from "../interaction/pointer-glow-grid.client";
import { RunningBorder } from "../ui/running-border";
import { FeatureIcon } from "../ui/feature-icon";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { ManagedText } from "../ui/managed-text";
import { SectionHeading } from "../ui/section-heading";

type DetailItem = PublicFeatureDetailProblemContent["problems"][number];

function DetailCard({
  className,
  item,
  phase
}: Readonly<{ className: string; item: DetailItem; phase?: number }>) {
  return (
    <article className={className} role="listitem">
      {phase !== undefined && item.showBorderGlow !== false && <RunningBorder phase={phase} />}
      <span
        aria-hidden="true"
        style={phase !== undefined ? { color: item.iconColor } : undefined}
        className={`${className}__icon`}
      >
        <FeatureIcon iconKey={item.iconKey} size={24} strokeWidth={1.8} />
      </span>
      <h3>
        <ManagedText text={item.title} />
      </h3>
      <FormattedManagedText text={item.description} />
    </article>
  );
}

export function FeatureDetailProblem({
  content,
  headingId
}: Readonly<{ content: PublicFeatureDetailProblemContent; headingId: string }>) {
  return (
    <>
      <SectionHeading
        description={content.description}
        eyebrow={content.eyebrow}
        id={headingId}
        title={content.title}
      />
      <PointerGlowGrid
        selector=".feature-detail-problem-card"
        className="feature-detail-problem-grid"
        role="list"
      >
        {content.problems.map((item, index) => (
          <DetailCard
            className="feature-detail-problem-card"
            phase={(index * 0.618034) % 1}
            item={item}
            key={item.id}
          />
        ))}
      </PointerGlowGrid>
    </>
  );
}

export function FeatureDetailProcess({
  content,
  headingId
}: Readonly<{ content: PublicFeatureDetailProcessContent; headingId: string }>) {
  return (
    <>
      <SectionHeading
        description={content.description}
        eyebrow={content.eyebrow}
        id={headingId}
        title={content.title}
      />
      <PointerGlowGrid
        selector=".feature-detail-process-step"
        className="feature-detail-process-track"
      >
        <ol className="feature-detail-process-list">
          {content.steps.map((step, index) => (
            <li className="feature-detail-process-step" key={step.id}>
              <span aria-hidden="true" className="feature-detail-process-step__number">
                {index + 1}
              </span>
              <h3>
                <ManagedText text={step.title} />
              </h3>
              <FormattedManagedText text={step.description} />
            </li>
          ))}
        </ol>
      </PointerGlowGrid>
    </>
  );
}

export function FeatureDetailBenefits({
  content,
  headingId
}: Readonly<{ content: PublicFeatureDetailBenefitsContent; headingId: string }>) {
  return (
    <>
      <SectionHeading
        description={content.description}
        eyebrow={content.eyebrow}
        id={headingId}
        title={content.title}
      />
      <PointerGlowGrid
        selector=".feature-detail-benefit-card"
        className="feature-detail-benefits-grid"
        role="list"
      >
        {content.benefits.map((item) => (
          <DetailCard className="feature-detail-benefit-card" item={item} key={item.id} />
        ))}
      </PointerGlowGrid>
      <div className="feature-detail-team">
        <header className="feature-detail-team__heading">
          <h3>
            <ManagedText text={content.teamTitle} />
          </h3>
          <FormattedManagedText text={content.teamDescription} />
        </header>
        <PointerGlowGrid
          selector=".feature-detail-team-card"
          className="feature-detail-team-grid"
          role="list"
        >
          {content.teamUseCases.map((item) => (
            <DetailCard className="feature-detail-team-card" item={item} key={item.id} />
          ))}
        </PointerGlowGrid>
      </div>
    </>
  );
}
