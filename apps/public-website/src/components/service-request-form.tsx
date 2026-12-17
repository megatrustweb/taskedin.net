"use client";

import { Building2, Mail, MapPin, Paperclip, Phone, Send, UserRound } from "lucide-react";
import { CountryPicker } from "./interaction/country-picker";
import { ContactInput } from "./ui/contact-input";
import { useRef, useState } from "react";
import { publicRequestId } from "./interaction/pricing-quote-input";
import type { BlockButtonStyle, ServiceRequestFormLabels } from "@taskedin/shared-types-validation";
import { withButtonStyle } from "./ui/button-style";
import { parsePublicServiceRequest } from "@taskedin/shared-types-validation/public-form-runtime";
import { defaultServiceRequestFormLabels as sharedDefaultServiceRequestFormLabels } from "@taskedin/shared-types-validation/service-request-form-values";

import { trackFormResult } from "../lib/analytics";
import type { CountryOption } from "../lib/countries";
import { submitServiceRequest } from "../lib/public-form-api-client";
import { localizedString } from "../lib/i18n";
import type { PublicCaptchaConfig, PublicRequestType, SupportedLanguage } from "../lib/types";
import {
  createContactIntent,
  runServiceRequestSubmission,
  type ServiceRequestSubmissionMode
} from "./service-request-submission";
import { TurnstileCaptchaIsland } from "./turnstile-captcha-island.client";

export type { ServiceRequestFormLabels };

export function defaultServiceRequestFormLabels(
  language: SupportedLanguage
): ServiceRequestFormLabels {
  return sharedDefaultServiceRequestFormLabels(language);
}

type ServiceRequestFormRequestType = Pick<PublicRequestType, "id" | "labelAr" | "labelEn">;

export interface ServiceRequestFormProps {
  buttonStyle?: BlockButtonStyle;
  captcha?: PublicCaptchaConfig | null;
  countries: CountryOption[];
  idPrefix: string;
  labels: ServiceRequestFormLabels;
  language: SupportedLanguage;
  requestTypes: ServiceRequestFormRequestType[];
  submissionMode?: ServiceRequestSubmissionMode;
}

type FieldName = "country" | "email" | "fullName" | "message" | "requestTypeId";
type FieldErrors = Partial<Record<FieldName, string>>;

function RequiredMark({ label }: Readonly<{ label: string }>) {
  return (
    <span aria-label={label} className="contact-form__required">
      *
    </span>
  );
}

function FieldError({ error, id }: Readonly<{ error?: string; id: string }>) {
  return error ? (
    <span className="contact-form__field-error" id={id}>
      {error}
    </span>
  ) : null;
}

// Disabling a pending submit button can send focus back to the document.
// Restore it to the response only if the visitor has not moved elsewhere.
function focusReceipt(node: HTMLDivElement | null) {
  if (node && document.activeElement === document.body) node.focus({ preventScroll: true });
}

export function ServiceRequestForm({
  buttonStyle,
  captcha,
  countries,
  idPrefix,
  labels,
  language,
  requestTypes,
  submissionMode = "live"
}: ServiceRequestFormProps) {
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [captchaToken, setCaptchaToken] = useState("");
  const [captchaResetVersion, setCaptchaResetVersion] = useState(0);
  const intent = useRef(createContactIntent(publicRequestId));
  const activeCaptcha = submissionMode === "live" ? captcha : null;
  const unavailable = requestTypes.length === 0;
  const controlsDisabled = unavailable || status === "submitting";
  const submitDisabled = controlsDisabled || Boolean(activeCaptcha && !captchaToken);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const parsed = parsePublicServiceRequest({
      fullName: String(form.get("fullName") ?? ""),
      companyName: String(form.get("companyName") ?? "") || undefined,
      email: String(form.get("email") ?? ""),
      phone: String(form.get("phone") ?? "") || undefined,
      country: String(form.get("country") ?? ""),
      city: String(form.get("city") ?? "") || undefined,
      requestTypeId: String(form.get("requestTypeId") ?? ""),
      message: String(form.get("message") ?? ""),
      ...(activeCaptcha ? { captchaToken } : {})
    });

    if (!parsed.success) {
      const invalidFields = new Set(parsed.invalidFields);
      setFieldErrors({
        country: invalidFields.has("country") ? labels.required : undefined,
        email: invalidFields.has("email") ? labels.errorDescription : undefined,
        fullName: invalidFields.has("fullName") ? labels.required : undefined,
        message: invalidFields.has("message") ? labels.messageHelp : undefined,
        requestTypeId: invalidFields.has("requestTypeId") ? labels.required : undefined
      });
      setStatus("error");
      return;
    }

    setFieldErrors({});
    setStatus("submitting");
    try {
      const request = submissionMode === "live" ? intent.current.prepare(parsed.data) : parsed.data;
      await runServiceRequestSubmission(submissionMode, request, {
        submit: submitServiceRequest,
        track: (name) => trackFormResult("service", name === "service_request_submit_success")
      });
      intent.current.clear();
      formElement.reset();
      setStatus("success");
    } catch {
      setStatus("error");
    } finally {
      if (activeCaptcha) {
        setCaptchaToken("");
        setCaptchaResetVersion((version) => version + 1);
      }
    }
  }

  return (
    <form
      className="contact-form"
      aria-busy={status === "submitting"}
      noValidate
      onSubmit={onSubmit}
    >
      {unavailable ? (
        <div className="contact-form__status contact-form__status--unavailable" role="status">
          <strong>{labels.unavailableTitle}</strong>
          <span>{labels.unavailableDescription}</span>
        </div>
      ) : null}

      <div className="contact-form__grid">
        <ContactInput
          idPrefix={idPrefix}
          name="fullName"
          icon={UserRound}
          autoComplete="name"
          disabled={controlsDisabled}
          label={labels.fullName}
          placeholder={labels.fullNamePlaceholder}
          requiredLabel={labels.required}
          error={fieldErrors.fullName}
        />
        <ContactInput
          idPrefix={idPrefix}
          name="companyName"
          icon={Building2}
          autoComplete="organization"
          disabled={controlsDisabled}
          label={labels.companyName}
          placeholder={labels.companyNamePlaceholder}
        />
        <ContactInput
          idPrefix={idPrefix}
          name="email"
          icon={Mail}
          autoComplete="email"
          type="email"
          disabled={controlsDisabled}
          label={labels.email}
          placeholder={labels.emailPlaceholder}
          requiredLabel={labels.required}
          error={fieldErrors.email}
        />
        <ContactInput
          idPrefix={idPrefix}
          name="phone"
          icon={Phone}
          autoComplete="tel"
          type="tel"
          disabled={controlsDisabled}
          label={labels.phone}
          placeholder={labels.phonePlaceholder}
        />
        <CountryPicker
          id={`${idPrefix}-country`}
          language={language}
          countries={countries}
          disabled={controlsDisabled}
          label={labels.country}
          requiredLabel={labels.required}
          error={fieldErrors.country}
          placeholder={labels.countryPlaceholder}
          onChoose={() => setFieldErrors((current) => ({ ...current, country: undefined }))}
        />
        <ContactInput
          idPrefix={idPrefix}
          name="city"
          icon={MapPin}
          autoComplete="address-level2"
          disabled={controlsDisabled}
          label={labels.city}
          placeholder={labels.cityPlaceholder}
        />
      </div>

      <fieldset
        aria-describedby={fieldErrors.requestTypeId ? `${idPrefix}-requestType-error` : undefined}
        className="contact-form__request-types"
        disabled={controlsDisabled}
      >
        <legend>
          {labels.requestType} <RequiredMark label={labels.required} />
        </legend>
        <span className="contact-form__request-placeholder">{labels.requestTypePlaceholder}</span>
        <div className="contact-form__request-options">
          {requestTypes.map((requestType) => (
            <label className="contact-form__request-chip" key={requestType.id}>
              <input name="requestTypeId" required type="radio" value={requestType.id} />
              <span>
                {localizedString(language, { ar: requestType.labelAr, en: requestType.labelEn })}
              </span>
            </label>
          ))}
        </div>
        <FieldError error={fieldErrors.requestTypeId} id={`${idPrefix}-requestType-error`} />
      </fieldset>

      <label
        className="contact-form__field contact-form__field--full"
        htmlFor={`${idPrefix}-message`}
      >
        <span>
          {labels.message} <RequiredMark label={labels.required} />
        </span>
        <textarea
          dir="auto"
          aria-describedby={`${idPrefix}-message-help${fieldErrors.message ? ` ${idPrefix}-message-error` : ""}`}
          aria-invalid={Boolean(fieldErrors.message)}
          disabled={controlsDisabled}
          id={`${idPrefix}-message`}
          minLength={20}
          name="message"
          placeholder={labels.messagePlaceholder}
          required
          rows={5}
        />
        <span className="contact-form__help" id={`${idPrefix}-message-help`}>
          {labels.messageHelp}
        </span>
        <FieldError error={fieldErrors.message} id={`${idPrefix}-message-error`} />
      </label>

      <div className="contact-form__attachment" aria-disabled="true">
        <span className="contact-form__attachment-icon">
          <Paperclip aria-hidden size={19} />
        </span>
        <span>
          <strong>{labels.attachment}</strong>
          <small>{labels.attachmentUnavailable}</small>
        </span>
      </div>

      {activeCaptcha?.provider === "unavailable" ? (
        <p role="alert" className="contact-form__status contact-form__status--error">
          {language === "ar"
            ? "التحقق غير متاح مؤقتًا. يُرجى المحاولة لاحقًا."
            : "Verification is temporarily unavailable. Please try again later."}
        </p>
      ) : activeCaptcha ? (
        <div className="contact-form__captcha" data-turnstile-captcha="pending">
          <TurnstileCaptchaIsland
            language={language}
            action={activeCaptcha.action}
            onTokenChange={setCaptchaToken}
            resetVersion={captchaResetVersion}
            siteKey={activeCaptcha.siteKey}
          />
        </div>
      ) : null}

      {status === "error" ? (
        <div
          aria-live="assertive"
          className="contact-form__status contact-form__status--error"
          ref={focusReceipt}
          tabIndex={-1}
          role="alert"
        >
          <strong>{labels.errorTitle}</strong>
          <span>{labels.errorDescription}</span>
        </div>
      ) : null}
      {status === "success" ? (
        <div
          aria-live="polite"
          className="contact-form__status contact-form__status--success"
          ref={focusReceipt}
          tabIndex={-1}
          role="status"
        >
          <strong>{labels.successTitle}</strong>
          <span>{labels.successDescription}</span>
        </div>
      ) : null}

      <button
        className={withButtonStyle("contact-form__submit", buttonStyle)}
        disabled={submitDisabled}
        type="submit"
      >
        <span>{status === "submitting" ? labels.submitting : labels.submit}</span>
        <Send aria-hidden className="contact-directional-icon" size={18} />
      </button>
    </form>
  );
}
