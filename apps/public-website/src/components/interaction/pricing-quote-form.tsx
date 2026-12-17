"use client";

import { defaultServiceRequestFormLabels } from "@taskedin/shared-types-validation/service-request-form-values";
import { Send } from "lucide-react";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";

import { trackFormResult } from "../../lib/analytics";
import { submitPricingQuote } from "../../lib/public-form-api-client";
import type { SupportedLanguage } from "../../lib/types";
import { runServiceRequestSubmission } from "../service-request-submission";
import { TurnstileCaptchaIsland } from "../turnstile-captcha-island.client";
import type { PricingPlanView, QuotePlan } from "../widgets/pricing-plan-view";
import { createQuoteSubmission } from "./pricing-quote-input";
import { CountryPicker } from "./country-picker";
import "../../styles/service-request-controls.css";
import styles from "./pricing-quote-form.module.css";

const fields = [
  { name: "fullName", type: "text", autoComplete: "name", maxLength: 160, minLength: 2 },
  { name: "companyName", type: "text", autoComplete: "organization", maxLength: 160, minLength: 2 },
  { name: "email", type: "email", autoComplete: "email", maxLength: 220, dir: "ltr" },
  { name: "phone", type: "tel", autoComplete: "tel", maxLength: 80, dir: "ltr" },
  { name: "country", type: "combobox" },
  {
    name: "teamSize",
    type: "number",
    autoComplete: "off",
    inputMode: "numeric",
    min: 1,
    max: 10000000,
    step: 1
  }
] as const;

export default function PricingQuoteForm({
  language,
  quote,
  modules
}: Readonly<{
  language: SupportedLanguage;
  quote: QuotePlan;
  modules: PricingPlanView["modules"];
}>) {
  const ar = language === "ar";
  const labels = {
    ...defaultServiceRequestFormLabels(language),
    teamSize: ar ? "عدد أفراد الفريق" : "Team size"
  };
  const messages = {
    fullName: ar ? "أدخل اسمًا من حرفين على الأقل." : "Enter at least two characters.",
    companyName: ar ? "أدخل اسم شركة من حرفين على الأقل." : "Enter at least two characters.",
    email: ar ? "أدخل بريدًا إلكترونيًا صحيحًا." : "Enter a valid email address.",
    phone: ar ? "أدخل رقم هاتف من 7 إلى 18 رقمًا." : "Enter a phone number with 7 to 18 digits.",
    country: labels.countryPlaceholder,
    teamSize: ar
      ? "أدخل عددًا صحيحًا من 1 إلى 10,000,000."
      : "Enter a whole number from 1 to 10,000,000."
  };
  const [request] = useState(() => createQuoteSubmission());
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [receipt, setReceipt] = useState("");
  const [errors, setErrors] = useState<readonly string[]>([]);
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaVersion, setCaptchaVersion] = useState(0);
  const result = useRef<HTMLDivElement>(null);
  const id = useId();
  const pending = status === "submitting";
  const disabled = pending || Boolean(quote.captcha && !captchaToken);

  useEffect(() => {
    if (status === "success" || status === "error") result.current?.focus();
  }, [status]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;
    const form = event.currentTarget;
    const parsed = request.parse(new FormData(form), quote.planId, captchaToken);
    if (!parsed.success) {
      setErrors(parsed.invalidFields);
      setStatus("idle");
      const field =
        parsed.invalidFields[0] === "country"
          ? form.querySelector<HTMLInputElement>('input[role="combobox"]')
          : form.elements.namedItem(parsed.invalidFields[0] ?? "");
      if (field instanceof HTMLElement) field.focus();
      return;
    }
    setErrors([]);
    setStatus("submitting");
    try {
      const response = await runServiceRequestSubmission(
        quote.preview ? "preview" : "live",
        parsed.data,
        {
          submit: submitPricingQuote,
          track: (name) => trackFormResult("quote", name === "service_request_submit_success")
        }
      );
      request.clear();
      form.reset();
      setReceipt(response?.id ?? "");
      setStatus("success");
    } catch {
      setStatus("error");
      if (quote.captcha) {
        setCaptchaToken("");
        setCaptchaVersion((version) => version + 1);
      }
    }
  }

  if (status === "success") {
    return (
      <div
        className="contact-form__status contact-form__status--success"
        role="status"
        tabIndex={-1}
        ref={result}
      >
        {quote.preview ? (
          ar ? (
            "معاينة فقط. لم يُرسل الطلب."
          ) : (
            "Preview only. No request was sent."
          )
        ) : (
          <>
            <strong>{labels.successTitle}</strong>
            <span>
              {ar ? "رقم الطلب" : "Request reference"} <bdi dir="ltr">{receipt}</bdi>
            </span>
          </>
        )}
      </div>
    );
  }

  return (
    <form className={`contact-form ${styles.form}`} noValidate onSubmit={submit}>
      <div className="contact-form__grid">
        {fields.map((field) => {
          const name = field.name;
          const invalid = errors.includes(name);
          const fieldId = `${id}-${name}`;
          if (field.type === "combobox") {
            return (
              <CountryPicker
                key={name}
                id={fieldId}
                disabled={pending}
                label={labels.country}
                requiredLabel={labels.required}
                language={language}
                error={invalid ? messages.country : undefined}
                onChoose={() =>
                  setErrors((previous) => previous.filter((field) => field !== "country"))
                }
              />
            );
          }
          const common = {
            id: fieldId,
            required: true,
            disabled: pending,
            "aria-invalid": invalid,
            "aria-describedby": invalid ? fieldId + "-error" : undefined
          };
          return (
            <label className="contact-form__field" htmlFor={fieldId} key={name}>
              <span>
                {labels[name]}{" "}
                <span aria-label={labels.required} className="contact-form__required">
                  *
                </span>
              </span>
              <input {...common} {...field} />
              {invalid ? (
                <span className="contact-form__field-error" id={fieldId + "-error"}>
                  {messages[name]}
                </span>
              ) : null}
            </label>
          );
        })}
      </div>
      {modules.length ? (
        <fieldset className={styles.modules} disabled={pending}>
          <legend>{ar ? "الوحدات التي تهمك (اختياري)" : "Modules of interest (optional)"}</legend>
          <div>
            {modules.map((module) => (
              <label key={module.id}>
                <input type="checkbox" name="pricingModuleIds" value={module.id} />
                {module.name}
              </label>
            ))}
          </div>
        </fieldset>
      ) : null}
      <label className="contact-form__field" htmlFor={id + "-message"}>
        <span>
          {labels.message} {ar ? "(اختياري)" : "(optional)"}
        </span>
        <textarea
          id={id + "-message"}
          name="message"
          rows={2}
          maxLength={4000}
          disabled={pending}
        />
      </label>
      {quote.captcha?.provider === "unavailable" ? (
        <p role="alert" className="contact-form__status contact-form__status--error">
          {ar
            ? "التحقق غير متاح مؤقتًا. يُرجى المحاولة لاحقًا."
            : "Verification is temporarily unavailable. Please try again later."}
        </p>
      ) : quote.captcha ? (
        <div className="contact-form__captcha">
          <TurnstileCaptchaIsland
            language={language}
            action={quote.captcha.action}
            siteKey={quote.captcha.siteKey}
            resetVersion={captchaVersion}
            onTokenChange={setCaptchaToken}
          />
        </div>
      ) : null}
      {status === "error" || errors.length ? (
        <div
          role="alert"
          tabIndex={-1}
          ref={result}
          className="contact-form__status contact-form__status--error"
        >
          {errors.length ? labels.errorDescription : labels.errorTitle}
        </div>
      ) : null}
      <button type="submit" className="contact-form__submit" disabled={disabled}>
        <Send aria-hidden size={17} />
        {pending ? labels.submitting : labels.submit}
      </button>
    </form>
  );
}
