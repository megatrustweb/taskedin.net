import type { ComparisonColumn, PublicPricingPlan } from "@taskedin/shared-types-validation";
import { PlanActions } from "../interaction/pricing-offer";
import { contentText } from "./home-widget-helpers";
import { pricingActionDestination, pricingPlanActionView } from "./pricing-plan-view";
import type { WidgetBlockProps } from "./widget-types";

export function ComparisonActions({
  context,
  plans,
  columns,
  period
}: Readonly<{
  context: WidgetBlockProps;
  plans: PublicPricingPlan[];
  columns?: Record<string, ComparisonColumn>;
  period: "yearly" | "monthly";
}>) {
  const { language } = context;
  const ar = language === "ar";
  if (plans.every((plan) => columns?.[plan.id]?.showAction === false)) return null;
  return (
    <tfoot>
      <tr>
        <th scope="row">
          {contentText(context.widget, "actionRowLabel") || (ar ? "اختر باقتك" : "Choose a plan")}
        </th>
        {plans.map((plan) => {
          const column = columns?.[plan.id];
          const view = pricingPlanActionView(plan, context);
          const label = (ar ? column?.ctaAr : column?.ctaEn)?.trim();
          const target = column?.externalLinkKey;
          const quote =
            !target && view.quote ? { ...view.quote, button: label || view.quote.button } : null;
          const cta = quote
            ? null
            : {
                label: label || view.cta?.label || (ar ? "اختر الباقة" : "Choose plan"),
                destination: pricingActionDestination(plan, context, target)
              };
          return (
            <td key={plan.id} data-popular={plan.isMostPopular || undefined}>
              {column?.showAction !== false && (
                <PlanActions language={language} plan={{ ...view, quote, cta }} period={period} />
              )}
            </td>
          );
        })}
      </tr>
    </tfoot>
  );
}
