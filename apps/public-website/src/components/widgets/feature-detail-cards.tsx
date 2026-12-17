import type {
  PublicFeatureDetailBenefitsContent,
  PublicFeatureDetailProblemContent,
  PublicFeatureDetailProcessContent
} from "@taskedin/shared-types-validation";

import { FeatureIcon } from "../ui/feature-icon";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { ManagedText } from "../ui/managed-text";
import { SectionHeading } from "../ui/section-heading";

type DetailItem = PublicFeatureDetailProblemContent["problems"][number];

function DetailCard({ className, item }: Readonly<{ className: string; item: DetailItem }>) {
  return (
    <article className={className} role="listitem">
      <span aria-hidden="true" className={`${className}__icon`}>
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
      <div className="feature-detail-problem-grid" role="list">
        {content.problems.map((item) => (
          <DetailCard className="feature-detail-problem-card" item={item} key={item.id} />
        ))}
      </div>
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
      <div className="feature-detail-benefits-grid" role="list">
        {content.benefits.map((item) => (
          <DetailCard className="feature-detail-benefit-card" item={item} key={item.id} />
        ))}
      </div>
      <div className="feature-detail-team">
        <header className="feature-detail-team__heading">
          <h3>
            <ManagedText text={content.teamTitle} />
          </h3>
          <FormattedManagedText text={content.teamDescription} />
        </header>
        <div className="feature-detail-team-grid" role="list">
          {content.teamUseCases.map((item) => (
            <DetailCard className="feature-detail-team-card" item={item} key={item.id} />
          ))}
        </div>
      </div>
    </>
  );
}
