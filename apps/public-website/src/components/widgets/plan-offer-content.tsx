import { resolvePricingModuleIcon } from "@taskedin/shared-types-validation/block-icons";
import type { PublicPricingPlan } from "@taskedin/shared-types-validation";
import { useId } from "react";

import { PlanLimits } from "../interaction/pricing-offer";
import { BlockIcon } from "../ui/block-icon";
import { ChecklistMark } from "../ui/checklist-mark";
import { CmsMedia } from "../ui/cms-media";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import type { WidgetBlockProps } from "./widget-types";
import type { PricingPlanView } from "./pricing-plan-view";

type ModuleSource = Pick<PublicPricingPlan["modules"][number], "nameEn" | "nameAr" | "iconKey">;

export function resolvePlanModuleIcon(item: ModuleSource) {
  const icon = resolvePricingModuleIcon(item);
  return icon === "boxes" && !item.iconKey ? undefined : icon;
}

export function PricingModuleIcon({
  media,
  size = 18,
  source
}: Readonly<{
  media?: PricingPlanView["modules"][number]["icon"];
  source?: ModuleSource;
  size?: number;
}>) {
  if (media) {
    return (
      <span aria-hidden="true">
        <CmsMedia media={media} sizes={`${size}px`} />
      </span>
    );
  }
  return <BlockIcon iconKey={source ? resolvePricingModuleIcon(source) : "boxes"} size={size} />;
}

export function PlanModuleIcons({
  language,
  title,
  pricing,
  modules,
  source
}: Readonly<{
  language: "ar" | "en";
  title?: string;
  pricing?: boolean;
  modules: PricingPlanView["modules"];
  source: PublicPricingPlan["modules"];
}>) {
  const id = useId();
  if (!modules.length) return null;
  const byId = new Map(source.map((item) => [item.id, item]));
  const fallback = language === "ar" ? "الوحدات المشمولة" : "Included modules";
  const label = title?.trim() ?? fallback;

  return (
    <div
      className={
        pricing ? "home-pricing__modules pricing-plan-card__modules" : "home-pricing__modules"
      }
      role="group"
      aria-labelledby={label ? id : undefined}
      aria-label={label ? undefined : fallback}
      data-plan-modules
    >
      {label && <h4 id={id}>{label}</h4>}
      <div>
        {modules.map((module, index) => {
          const hintId = `${id}-${index}`;
          const icon = (
            <PricingModuleIcon media={module.icon} size={36} source={byId.get(module.id)} />
          );
          return (
            <span key={module.id} className="home-pricing__module">
              {module.href ? (
                <a href={module.href} aria-label={module.name} aria-describedby={hintId}>
                  {icon}
                </a>
              ) : (
                <button type="button" aria-label={module.name} aria-describedby={hintId}>
                  {icon}
                </button>
              )}
              <span role="tooltip" id={hintId}>
                <span aria-hidden={module.tooltip ? true : undefined}>{module.name}</span>
                {module.tooltip ? <span className="sr-only">{module.tooltip}</span> : null}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}

/** Decorative folded shapes use the catalogue order, even when a block reorders plans. */
function ModularPlanArt({ index }: Readonly<{ index: number }>) {
  return (
    <svg
      className="pricing-plan-card__art"
      viewBox="0 0 40 40"
      width="40"
      height="40"
      fill="currentColor"
      aria-hidden="true"
    >
      {index === 0 ? (
        <>
          <path d="M3 17 37 3 13 22Z" fill="var(--color-secondary)" />
          <path d="M13 22 37 3 17 27 13 35Z" opacity=".55" />
          <path d="M17 27 37 3 26 35Z" />
          <path d="M17 27 20 30 13 35Z" opacity=".8" />
        </>
      ) : index === 1 ? (
        <>
          <path d="M18 3H34L6 24Z" fill="var(--color-secondary)" />
          <path d="M6 24 34 3 23 17 16 24Z" opacity=".65" />
          <path d="M16 24 23 17H35L10 38Z" />
          <path d="M16 24 23 17H35Z" opacity=".28" fill="var(--color-on-brand)" />
        </>
      ) : index === 2 ? (
        <>
          <path d="M2 15 11 5H29L38 15 20 36Z" opacity=".65" />
          <path d="M2 15 11 5H29L38 15Z" fill="var(--color-secondary)" />
          <path d="M11 5 14 15 20 5 26 15 29 5Z" fill="var(--color-on-brand)" opacity=".55" />
          <path d="M14 15H26L20 36Z" />
          <path d="M26 15H38L20 36Z" opacity=".65" />
        </>
      ) : index === 3 ? (
        <>
          <path d="M2 10 11 18 20 4 29 18 38 10 33 30H7Z" fill="var(--color-secondary)" />
          <path d="M7 30 20 4 33 30Z" opacity=".62" />
          <path d="M2 10 20 25 38 10 33 30H7Z" />
          <path d="M7 30 20 25 33 30Z" fill="var(--color-on-brand)" opacity=".32" />
          <path d="M7 32H33L32 36H8Z" />
        </>
      ) : (
        <>
          <path d="M20 2 25 13 38 15 29 24 31 37 20 31 9 37 11 24 2 15 15 13Z" />
          <path d="M20 2 25 13 20 21 2 15 15 13Z" fill="var(--color-secondary)" />
          <path d="M20 21 38 15 29 24 31 37Z" fill="var(--color-on-brand)" opacity=".3" />
          <path d="M20 21 20 31 9 37Z" fill="var(--color-secondary)" opacity=".8" />
        </>
      )}
    </svg>
  );
}

function PlanIntroduction({
  plan,
  popular,
  pricing,
  catalogueIndex
}: Readonly<{
  plan: Pick<PricingPlanView, "name" | "highlighted" | "description">;
  popular: string;
  pricing: boolean;
  catalogueIndex?: number;
}>) {
  if (pricing) {
    return (
      <header className="pricing-plan-card__header">
        <div className="pricing-plan-card__identity">
          <div className="pricing-plan-card__title">
            <ModularPlanArt index={catalogueIndex ?? 0} />
            {plan.name && <h3>{plan.name}</h3>}
          </div>
          {plan.highlighted && popular ? (
            <span className="pricing-plan-card__popular">{popular}</span>
          ) : null}
        </div>
        {plan.description && (
          <div className="pricing-plan-card__description">
            <FormattedManagedText text={plan.description} />
          </div>
        )}
      </header>
    );
  }
  return (
    <>
      {plan.highlighted && popular ? <p className="home-pricing__popular">{popular}</p> : null}
      {plan.name || plan.description ? (
        <header className="home-pricing__card-header">
          <span className="home-pricing__layers" aria-hidden="true">
            <span />
          </span>
          {plan.name ? <h3 className="home-pricing__plan-name">{plan.name}</h3> : null}
          {plan.description ? (
            <div className="home-pricing__description">
              <FormattedManagedText text={plan.description} />
            </div>
          ) : null}
        </header>
      ) : null}
    </>
  );
}

function PlanFeatures({
  plan,
  label,
  limitsLabel,
  pricing
}: Readonly<{
  plan: Pick<PricingPlanView, "key" | "features" | "limits">;
  label: string;
  limitsLabel: string;
  pricing: boolean;
}>) {
  if (!plan.features.length && !plan.limits.length) return null;
  return (
    <div className={pricing ? "pricing-plan-card__features" : "home-pricing__features"}>
      {label && plan.features.length > 0 ? <h4>{label}</h4> : null}
      {plan.features.length > 0 && (
        <ul>
          {plan.features.map((feature, index) => (
            <li key={`${plan.key}-${index}`}>
              <span className="plan-feature-icon" aria-hidden="true">
                {feature.icon ? (
                  <CmsMedia media={feature.icon} sizes="20px" />
                ) : feature.iconKey === "badge-check" ? (
                  <ChecklistMark size={20} />
                ) : (
                  <BlockIcon iconKey={feature.iconKey} size={20} />
                )}
              </span>
              <span>{feature.label}</span>
            </li>
          ))}
        </ul>
      )}
      {plan.limits.length > 0 && (
        <div className="plan-limits">
          {limitsLabel && <h4>{limitsLabel}</h4>}
          <PlanLimits limits={plan.limits} />
        </div>
      )}
    </div>
  );
}

/** Keep static markup on the server and pass only the billing and quote data to the island. */
export function presentPlanOffer(
  plan: PricingPlanView,
  source: PublicPricingPlan,
  options: Readonly<{
    surface: "home" | "pricing";
    catalogueIndex?: number;
    language: "ar" | "en";
    popular: string;
    featuresLabel: string;
    limitsLabel: string;
    modulesLabel: string;
    config: WidgetBlockProps["widget"]["config"];
  }>
) {
  const { description, features, limits, modules, ...billingPlan } = plan;
  const pricing = options.surface === "pricing";
  const { showFeatures, showLimits, showModules } = options.config;
  return {
    ...billingPlan,
    modules: plan.quote ? modules.map(({ id, name }) => ({ id, name })) : [],
    introduction: (
      <PlanIntroduction
        plan={{ name: plan.name, highlighted: plan.highlighted, description }}
        popular={options.popular}
        catalogueIndex={options.catalogueIndex}
        pricing={pricing}
      />
    ),
    inclusions: (
      <>
        <PlanFeatures
          plan={{
            key: plan.key,
            features: showFeatures === false ? [] : features,
            limits: showLimits === false ? [] : limits
          }}
          limitsLabel={options.limitsLabel}
          label={showFeatures === false ? "" : options.featuresLabel}
          pricing={pricing}
        />
        {showModules !== false && (
          <PlanModuleIcons
            pricing={pricing}
            language={options.language}
            title={options.modulesLabel}
            modules={modules}
            source={source.modules}
          />
        )}
      </>
    )
  };
}

export type PlanOffer = ReturnType<typeof presentPlanOffer>;
