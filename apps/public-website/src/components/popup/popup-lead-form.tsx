"use client";

import "../../styles/promotional-popup-lead.css";

import type { PopupLeadFields, PopupLeadFormLabels } from "@taskedin/shared-types-validation";
import { parsePopupLeadFields } from "@taskedin/shared-types-validation/public-form-runtime";
import { useRef, useState, type FormEvent } from "react";

import { submitPopupLead } from "../../lib/public-form-api-client";
import { trackFormResult } from "../../lib/analytics";
import type { SupportedLanguage } from "../../lib/types";
import { publicRequestId } from "../interaction/pricing-quote-input";
import {
  createPopupLeadIdempotencyKeyStore,
  runPopupLeadSubmission
} from "./popup-lead-submission";

export type PopupLeadFormContext =
  | { mode: "preview" }
  | {
      mode: "live";
      campaignId: string;
      campaignPublicRevision: number;
      pageId: string;
      language: SupportedLanguage;
    };

const leadFields = [
  { autocomplete: "given-name", key: "firstName", maxLength: 80, type: "text" },
  { autocomplete: "family-name", key: "lastName", maxLength: 80, type: "text" },
  { autocomplete: "tel", key: "phone", maxLength: 30, type: "tel" },
  { autocomplete: "email", key: "email", maxLength: 220, type: "email" },
  { autocomplete: "organization", key: "companyName", maxLength: 160, type: "text" },
  { autocomplete: "organization-title", key: "role", maxLength: 160, type: "text" }
] as const satisfies ReadonlyArray<{
  autocomplete: string;
  key: keyof PopupLeadFields;
  maxLength: number;
  type: "email" | "tel" | "text";
}>;

type FieldErrors = Partial<Record<keyof PopupLeadFields, string>>;

export function PopupLeadForm({
  context,
  idPrefix,
  labels
}: Readonly<{
  context: PopupLeadFormContext;
  idPrefix: string;
  labels: PopupLeadFormLabels;
}>) {
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const idempotencyKeyRef = useRef(createPopupLeadIdempotencyKeyStore(publicRequestId));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    for (const control of form.elements) {
      if (control instanceof HTMLInputElement) control.setCustomValidity("");
    }
    const values = Object.fromEntries(
      leadFields.map(({ key }) => [key, String(new FormData(form).get(key) ?? "")])
    ) as Record<keyof PopupLeadFields, string>;
    const parsed = parsePopupLeadFields(values);
    if (!parsed.success) {
      const errors: FieldErrors = {};
      for (const key of parsed.invalidFields) {
        errors[key] ??= values[key] ? labels.errorDescription : labels.required;
      }
      setFieldErrors(errors);
      setStatus("error");
      const firstInvalid = leadFields
        .map(({ key }) => form.elements.namedItem(key))
        .find(
          (control) =>
            control instanceof HTMLInputElement && errors[control.name as keyof PopupLeadFields]
        );
      if (firstInvalid instanceof HTMLInputElement) {
        firstInvalid.setCustomValidity(errors[firstInvalid.name as keyof PopupLeadFields] ?? "");
        firstInvalid.focus();
      }
      return;
    }

    setFieldErrors({});
    setStatus("submitting");
    try {
      const fields =
        context.mode === "live"
          ? {
              ...parsed.data,
              popupCampaignId: context.campaignId,
              campaignPublicRevision: context.campaignPublicRevision,
              pageId: context.pageId,
              language: context.language
            }
          : undefined;
      const command = fields
        ? {
            mode: "live" as const,
            input: { ...fields, idempotencyKey: idempotencyKeyRef.current.current(fields) }
          }
        : { mode: "preview" as const };
      await runPopupLeadSubmission(command, submitPopupLead);
      if (command.mode === "live") trackFormResult("popup", true);
      form.reset();
      idempotencyKeyRef.current.markSucceeded();
      setStatus("success");
    } catch {
      if (context.mode === "live") trackFormResult("popup", false);
      setStatus("error");
    }
  }

  return (
    <form className="promotional-popup__lead-form" noValidate onSubmit={submit}>
      <div className="promotional-popup__lead-grid">
        {leadFields.map(({ autocomplete, key, maxLength, type }) => {
          const inputId = `${idPrefix}-${key}`;
          const errorId = `${inputId}-error`;
          const placeholderKey = `${key}Placeholder` as keyof PopupLeadFormLabels;
          return (
            <label className="promotional-popup__lead-field" htmlFor={inputId} key={key}>
              <span>
                {labels[key]} <span aria-hidden="true">*</span>
              </span>
              <input
                aria-describedby={fieldErrors[key] ? errorId : undefined}
                aria-invalid={fieldErrors[key] ? "true" : undefined}
                autoComplete={autocomplete}
                disabled={status === "submitting"}
                id={inputId}
                maxLength={maxLength}
                name={key}
                placeholder={String(labels[placeholderKey])}
                required
                type={type}
              />
              {fieldErrors[key] ? (
                <small id={errorId} role="alert">
                  {fieldErrors[key]}
                </small>
              ) : null}
            </label>
          );
        })}
      </div>
      <button disabled={status === "submitting"} type="submit">
        {status === "submitting" ? labels.submitting : labels.submit}
      </button>
      <div aria-live="polite" className="promotional-popup__lead-status">
        {status === "success" ? (
          <>
            <strong>{labels.successTitle}</strong>
            <span>{labels.successDescription}</span>
          </>
        ) : null}
        {status === "error" && Object.keys(fieldErrors).length === 0 ? (
          <>
            <strong>{labels.errorTitle}</strong>
            <span>{labels.errorDescription}</span>
          </>
        ) : null}
      </div>
    </form>
  );
}
