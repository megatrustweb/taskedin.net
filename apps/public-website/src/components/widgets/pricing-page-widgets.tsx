import { pricingPlanLabels } from "@taskedin/shared-types-validation";
import { isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import { BlockIcon } from "../ui/block-icon";
import { ActionBanner } from "./action-banner";
import { CircleCheckBig, ExternalLink, Settings2 } from "lucide-react";
import type { ReactNode } from "react";

import { localizedString } from "../../lib/i18n";
import { pricingPlanView, selectedPricingPlans } from "./pricing-plan-view";
import { presentPlanOffer } from "./plan-offer-content";
import { FaqAccordion } from "../interaction/faq-accordion.client";
import type { PricingBillingPeriod } from "../interaction/pricing-billing-cards.client";
import { PricingBillingCardsIsland } from "../interaction/pricing-billing-cards-island.client";
import { MotionBoundary } from "../interaction/motion-boundary";
import { BackgroundDecoration } from "../ui/background-decoration";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { LocalizedNumber } from "../ui/localized-number";
import { ManagedText } from "../ui/managed-text";
import { SectionHeading } from "../ui/section-heading";
import { SectionShell } from "../ui/section-shell";
import {
  configNumber,
  configText,
  contentItems,
  contentText,
  itemText
} from "./home-widget-helpers";
import { PricingComparisonTable } from "./pricing-comparison-table";
import type {
  PricingCapablePublicWidgetPresentation,
  PublicWidgetViewModel,
  WidgetBlockProps
} from "./widget-types";

function pricingPresentation(
  widget: PublicWidgetViewModel
): PricingCapablePublicWidgetPresentation {
  if (widget.presentation.dispatch !== "pricing") {
    throw new Error(`Pricing renderer received non-Pricing widget ${widget.key}`);
  }
  return widget.presentation.value;
}

function PricingWidgetFrame({
  children,
  className,
  headingId,
  widget
}: Readonly<{
  children: ReactNode;
  className: string;
  headingId?: string;
  widget: PublicWidgetViewModel;
}>) {
  const presentation = pricingPresentation(widget);
  const content = (
    <div
      className={`pricing-page-widget ${className}`}
      data-widget-key={presentation.widgetKey}
      data-widget-preset={presentation.preset}
    >
      {children}
    </div>
  );
  return (
    <SectionShell
      surface={widget.sectionBackground}
      alignment={presentation.alignment}
      background={presentation.background}
      className={`pricing-page-section pricing-page-section--${presentation.widgetKey}--${presentation.preset}`}
      contained={false}
      density={presentation.density}
      headingScale={presentation.headingScale}
      labelledBy={contentText(widget, "title", "heading") ? headingId : undefined}
      mediaPosition={presentation.mediaPosition}
      presentation={presentation.layout}
      windowBehavior={presentation.windowBehavior}
      width="content"
    >
      {!widget.sectionBackground?.decorations && (
        <BackgroundDecoration preset={presentation.background} />
      )}
      <div className="section-shell__container">
        {presentation.motion === "none" ? (
          content
        ) : (
          <MotionBoundary
            id={widget.id}
            immediateEntrance={presentation.preset === "pricingHero"}
            intensity={presentation.intensity}
            sectionMotion={presentation.motion}
          >
            {content}
          </MotionBoundary>
        )}
      </div>
    </SectionShell>
  );
}

function PricingHeading({
  level = 2,
  widget
}: Readonly<{ level?: 1 | 2; widget: PublicWidgetViewModel }>) {
  const title = contentText(widget, "title", "heading");
  const eyebrow = contentText(widget, "eyebrow", "kicker");
  const presentation = pricingPresentation(widget);
  if (!title) {
    if (!eyebrow || presentation.preset !== "pricingPlans") return null;
    return (
      <header className="cms-section-heading">
        <p className="cms-section-heading__eyebrow">
          <ManagedText
            intensity={presentation.intensity}
            sectionMotion={presentation.motion}
            text={eyebrow}
          />
        </p>
      </header>
    );
  }
  return (
    <SectionHeading
      description={contentText(widget, "description", "subtitle")}
      eyebrow={eyebrow}
      id={`${widget.id}-heading`}
      intensity={presentation.intensity}
      level={level}
      sectionMotion={presentation.motion}
      title={title}
    />
  );
}

function PricingHero({ widget }: Readonly<WidgetBlockProps>) {
  if (!contentText(widget, "title")) return null;
  return (
    <PricingWidgetFrame
      className="pricing-page-hero"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <PricingHeading level={1} widget={widget} />
    </PricingWidgetFrame>
  );
}

function PricingPlans(props: Readonly<WidgetBlockProps>) {
  const { collections, language, widget } = props;
  const ar = language === "ar";
  const options = {
    surface: "pricing" as const,
    language,
    config: widget.config,
    popular: contentText(widget, "popularLabel") || (ar ? "الأكثر شيوعًا" : "Most popular"),
    ...pricingPlanLabels("pricing", language, widget.content)
  };
  const catalogue = selectedPricingPlans(collections.pricing.plans, undefined);
  const plans = selectedPricingPlans(catalogue, widget.config.selectedPlanIds)
    .map((source) => ({ source, plan: pricingPlanView(source, props) }))
    .filter(({ plan }) => plan.name)
    .map(({ source, plan }) =>
      presentPlanOffer(plan, source, {
        ...options,
        catalogueIndex: catalogue.indexOf(source)
      })
    );
  const hasTitle = Boolean(contentText(widget, "title", "heading"));
  if (!plans.length && !hasTitle) return null;
  const configuredPeriod = configText(widget.config, "defaultBillingPeriod");
  const defaultPeriod: PricingBillingPeriod = configuredPeriod === "yearly" ? "yearly" : "monthly";
  return (
    <PricingWidgetFrame
      className="pricing-page-plans"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <PricingHeading widget={widget} />
      {!hasTitle && <h2 className="sr-only">{ar ? "الباقات" : "Plans"}</h2>}
      {plans.length ? (
        <PricingBillingCardsIsland
          key={props.editorPreview ? defaultPeriod : undefined}
          defaultPeriod={defaultPeriod}
          showBillingToggle={widget.config.showBillingToggle !== false}
          direction={ar ? "rtl" : "ltr"}
          language={language}
          labels={{
            billingSelector: ar ? "اختيار دورة الفوترة" : "Choose billing period",
            monthly: contentText(widget, "monthlyLabel") || (ar ? "شهريًا" : "Monthly"),
            yearly: contentText(widget, "yearlyLabel") || (ar ? "سنويًا" : "Yearly"),
            currentPrice: contentText(widget, "currentPriceLabel"),
            annualEquivalent: contentText(widget, "annualEquivalentLabel"),
            yearlyPeriod: contentText(widget, "yearlyPeriodLabel"),
            beforePrice: contentText(widget, "beforePriceLabel"),
            save: contentText(widget, "saveLabel") || (ar ? "وفر" : "Save"),
            billedAnnually:
              contentText(widget, "annualBillingLabel") ||
              (ar ? "تُدفع سنويًا بقيمة" : "Billed annually at")
          }}
          plans={plans}
        />
      ) : null}
    </PricingWidgetFrame>
  );
}

const explainerIcons = [Settings2, CircleCheckBig, ExternalLink] as const;

function PricingExplainer({ language, widget }: Readonly<WidgetBlockProps>) {
  const steps = contentItems(widget, "steps").filter(
    (step) => itemText(step, "title") || itemText(step, "description")
  );
  return (
    <PricingWidgetFrame
      className="pricing-page-explainer"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <PricingHeading widget={widget} />
      {steps.length ? (
        <ol className="pricing-explainer__steps">
          {steps.map((step, index) => {
            const iconKey = itemText(step, "iconKey");
            const Icon = explainerIcons[index % explainerIcons.length]!;
            return (
              <li key={itemText(step, "id") || `${widget.id}-step-${index}`}>
                <span className="pricing-explainer__number">
                  <LocalizedNumber language={language} value={index + 1} />
                </span>
                <span className="pricing-explainer__icon">
                  {isBlockIconKey(iconKey) ? (
                    <BlockIcon iconKey={iconKey} size={30} />
                  ) : (
                    <Icon aria-hidden size={30} strokeWidth={1.8} />
                  )}
                </span>
                <h3>{itemText(step, "title")}</h3>
                <FormattedManagedText
                  sectionMotion="none"
                  text={itemText(step, "description", "body")}
                />
              </li>
            );
          })}
        </ol>
      ) : null}
    </PricingWidgetFrame>
  );
}

function PricingFaq({ collections, language, widget }: Readonly<WidgetBlockProps>) {
  const categoryKey = configText(widget.config, "categoryKey") || "pricing";
  const items = collections.faqs
    .filter((faq) => (faq.category?.key ?? faq.categoryKey) === categoryKey)
    .map((faq) => ({
      id: faq.id,
      question: localizedString(language, { ar: faq.questionAr, en: faq.questionEn }),
      answer: localizedString(language, { ar: faq.answerAr, en: faq.answerEn })
    }))
    .filter((faq) => faq.question || faq.answer);
  const presentation = pricingPresentation(widget);
  return (
    <PricingWidgetFrame
      className="pricing-page-faq"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <div className="pricing-page-faq__heading">
        <PricingHeading widget={widget} />
      </div>
      {items.length ? (
        <FaqAccordion
          initialExpandedIndex={configNumber(widget.config, "initialExpandedIndex", 0)}
          intensity={presentation.intensity}
          items={items}
          sectionMotion={presentation.motion}
          widgetId={widget.id}
        />
      ) : null}
    </PricingWidgetFrame>
  );
}

function PricingCta(props: Readonly<WidgetBlockProps>) {
  const { widget } = props;
  if (!contentText(widget, "title")) return null;
  return (
    <PricingWidgetFrame
      className="pricing-page-cta"
      headingId={`${widget.id}-heading`}
      widget={widget}
    >
      <PricingHeading widget={widget} />
      <ActionBanner {...props} />
    </PricingWidgetFrame>
  );
}

export function PricingPageWidget({
  presentation,
  ...props
}: Readonly<WidgetBlockProps & { presentation: PricingCapablePublicWidgetPresentation }>) {
  switch (presentation.preset) {
    case "pricingHero":
      return <PricingHero {...props} />;
    case "pricingPlans":
      return <PricingPlans {...props} />;
    case "pricingComparison":
      return (
        <PricingWidgetFrame
          className="pricing-page-comparison"
          headingId={`${props.widget.id}-heading`}
          widget={props.widget}
        >
          <PricingHeading widget={props.widget} />
          <PricingComparisonTable {...props} />
        </PricingWidgetFrame>
      );
    case "pricingExplainer":
      return <PricingExplainer {...props} />;
    case "pricingFaq":
      return <PricingFaq {...props} />;
    case "pricingCta":
      return <PricingCta {...props} />;
    default:
      return null;
  }
}
