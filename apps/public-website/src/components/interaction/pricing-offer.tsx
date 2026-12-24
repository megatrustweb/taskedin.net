"use client";

import { PackageCheck, X } from "lucide-react";
import { lazy, Suspense, useCallback, useId, useRef, useState } from "react";

import { trackEvent } from "../../lib/analytics";
import type { SupportedLanguage } from "../../lib/types";
import { CmsLink, PrimaryLetterSwapLabel, withButtonStyle } from "../ui/cms-link";
import { buttonLabel } from "../ui/button-style";
import { CmsMedia } from "../ui/cms-media";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import type { PricingPlanView, QuoteModule, QuotePlan } from "../widgets/pricing-plan-view";
import styles from "./pricing-offer.module.css";

const loadQuoteForm = () => import("./pricing-quote-form");
const QuoteForm = lazy(() => loadQuoteForm().catch(() => ({ default: QuoteUnavailable })));

function QuoteUnavailable({
  language,
  quote
}: Readonly<{ language: SupportedLanguage; quote: QuotePlan }>) {
  const ar = language === "ar";
  return (
    <p role="alert">
      {ar ? "تعذّر تحميل النموذج. " : "Could not load the form. "}
      {quote.href ? <a href={quote.href}>{ar ? "تواصل معنا" : "Contact us"}</a> : null}
    </p>
  );
}

export function QuoteSummary({ quote }: Readonly<{ quote: QuotePlan }>) {
  return (
    <div className={styles.summary} data-quote-summary>
      <strong>{quote.title}</strong>
      <FormattedManagedText text={quote.description} />
    </div>
  );
}

export function PlanModules({ modules }: Readonly<{ modules: PricingPlanView["modules"] }>) {
  if (!modules.length) return null;
  return (
    <div className={styles.modules} data-plan-modules>
      <div>
        {modules.map((module) => (
          <span key={module.id} title={module.tooltip || undefined}>
            {module.icon ? (
              <CmsMedia media={module.icon} sizes="24px" />
            ) : (
              <PackageCheck aria-hidden size={16} />
            )}
            {module.name}
          </span>
        ))}
      </div>
    </div>
  );
}

export function PlanLimits({ limits }: Readonly<{ limits: string[] }>) {
  if (!limits.length) return null;
  return (
    <div className={styles.limits}>
      {limits.map((limit, index) => (
        <span key={index}>{limit}</span>
      ))}
    </div>
  );
}

type QuoteContext = Pick<PricingPlanView, "key" | "name" | "planButtonStyle"> & {
  modules: QuoteModule[];
};

function quoteLink(plan: QuoteContext, quote: QuotePlan) {
  return quote.href ? (
    <a
      className={withButtonStyle("cms-link cms-link--primary", plan.planButtonStyle)}
      href={quote.href}
    >
      {buttonLabel(quote.button, plan.planButtonStyle)}
    </a>
  ) : null;
}

function QuoteAction({
  language,
  plan,
  quote
}: Readonly<{
  language: SupportedLanguage;
  plan: QuoteContext;
  quote: QuotePlan;
}>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const dialogId = useId();
  const titleId = useId();
  const [open, setOpen] = useState(false);
  const ar = language === "ar";
  // The browser can open a declarative dialog even before React attaches its handlers.
  const bindDialog = useCallback((node: HTMLDialogElement | null) => {
    dialog.current = node;
    if (node?.open) setOpen(true);
  }, []);
  function prefetchForm() {
    void loadQuoteForm().catch(() => undefined);
  }
  return (
    <>
      <button
        className={withButtonStyle(
          `cms-link cms-link--primary ${styles.trigger}`,
          plan.planButtonStyle
        )}
        type="button"
        aria-haspopup="dialog"
        aria-controls={dialogId}
        {...{ commandfor: dialogId, command: "show-modal" }}
        onPointerEnter={prefetchForm}
        onFocus={prefetchForm}
        onClick={(event) => {
          const element = dialog.current;
          if (!element?.showModal || element.open) return;
          event.preventDefault();
          // Lock scrolling without adding a new gutter on pages with no scrollbar space.
          element.toggleAttribute(
            "data-no-gutter",
            window.innerWidth === document.documentElement.clientWidth
          );
          element.showModal();
          setOpen(true);
          if (!quote.preview) trackEvent("pricing_plan_cta_click", { planKey: plan.key });
        }}
      >
        <PrimaryLetterSwapLabel label={buttonLabel(quote.button, plan.planButtonStyle)} />
      </button>
      {quote.href ? <noscript>{quoteLink(plan, quote)}</noscript> : null}
      <dialog
        id={dialogId}
        className={styles.dialog}
        data-page-scroll-native
        ref={bindDialog}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
      >
        <div className={styles.heading} data-quote-heading>
          <div id={titleId}>
            <span>{ar ? "طلب عرض سعر" : "Request a quote"}</span>
            <strong>{plan.name}</strong>
          </div>
          <button
            aria-label={ar ? "إغلاق" : "Close"}
            {...{ commandfor: dialogId, command: "close" }}
            type="button"
            onClick={(event) => {
              event.preventDefault();
              dialog.current?.close();
            }}
          >
            <X aria-hidden size={20} />
          </button>
        </div>
        {open ? (
          <Suspense fallback={<p role="status">{ar ? "جارٍ تحميل النموذج…" : "Loading form…"}</p>}>
            <QuoteForm language={language} quote={quote} modules={plan.modules} />
          </Suspense>
        ) : (
          <p role="status">{ar ? "جارٍ تحميل النموذج…" : "Loading form…"}</p>
        )}
      </dialog>
    </>
  );
}

export function PlanActions({
  plan,
  language,
  staticCatalogue,
  period
}: Readonly<{
  staticCatalogue?: boolean;
  plan: QuoteContext & Pick<PricingPlanView, "cta" | "quote" | "trial" | "trialButtonStyle">;
  language: SupportedLanguage;
  period: "monthly" | "yearly";
}>) {
  const { cta, quote, trial } = plan;
  function link(action: PricingPlanView["cta"], secondary: boolean) {
    if (!action) return null;
    const { destination, label } = action;
    return destination ? (
      <CmsLink
        buttonStyle={secondary ? plan.trialButtonStyle : plan.planButtonStyle}
        {...destination}
        state="enabled"
        tracking={{
          eventName: "pricing_plan_cta_click",
          eventParams: { ...(!secondary ? { billingPeriod: period } : {}), planKey: plan.key }
        }}
        variant={secondary ? "text" : "primary"}
      >
        {label}
      </CmsLink>
    ) : (
      <CmsLink buttonStyle={plan.planButtonStyle} state="disabled" variant="primary">
        {label}
      </CmsLink>
    );
  }
  return (
    <>
      {quote ? (
        staticCatalogue ? (
          quoteLink(plan, quote)
        ) : (
          <QuoteAction plan={plan} language={language} quote={quote} />
        )
      ) : (
        link(cta, false)
      )}
      {trial ? (
        <div className={styles.trial} data-plan-trial>
          {link(trial, true)}
        </div>
      ) : null}
    </>
  );
}
