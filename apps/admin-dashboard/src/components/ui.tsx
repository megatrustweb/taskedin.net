"use client";

import Link from "next/link";
import { ChevronDown, Loader2 } from "lucide-react";
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes
} from "react";
import { createContext, isValidElement, useContext, useId } from "react";
import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";
import { resolveStoredAdminMessage } from "../i18n/stored-admin-message";
import { PermissionDenied } from "./auth/permission-denied";
import { FieldHelp } from "./field-help";
export { PageHeading } from "./page-heading";

const FieldControlIdContext = createContext<string | undefined>(undefined);

export function Button({
  children,
  className,
  variant = "primary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" }) {
  return (
    <button
      className={`button${variant === "primary" ? "" : ` ${variant}`}${className ? ` ${className}` : ""}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function LinkButton({
  href,
  children,
  className,
  variant = "primary"
}: Readonly<{
  href: string;
  children: ReactNode;
  className?: string;
  variant?: "primary" | "secondary";
}>) {
  return (
    <Link
      className={`button${variant === "primary" ? "" : ` ${variant}`}${className ? ` ${className}` : ""}`}
      href={href}
    >
      {children}
    </Link>
  );
}

export function Field({
  className,
  label,
  htmlFor,
  error,
  errorId,
  hint,
  children
}: Readonly<{
  className?: string;
  label: string;
  htmlFor?: string;
  error?: string;
  errorId?: string;
  hint?: string;
  children: ReactNode;
}>) {
  const { locale } = useOptionalAdminI18n();
  const generatedId = useId();
  const hasDirectControl =
    isValidElement(children) &&
    [TextInput, SelectInput, FilterSelectInput, TextareaInput].includes(
      children.type as typeof TextInput
    );
  const controlId =
    htmlFor ?? (hasDirectControl ? `admin-field-${generatedId.replace(/:/g, "")}` : undefined);

  return (
    <div className={`field${className ? ` ${className}` : ""}`}>
      <div className="field-label-row">
        <label htmlFor={controlId}>{label}</label>
        {hint ? <FieldHelp label={label} hint={hint} /> : null}
      </div>
      <FieldControlIdContext.Provider value={controlId}>{children}</FieldControlIdContext.Provider>
      {error ? (
        <span className="field-error" id={errorId}>
          {resolveStoredAdminMessage(error, locale)}
        </span>
      ) : null}
    </div>
  );
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const fieldControlId = useContext(FieldControlIdContext);
  return (
    <input
      {...props}
      step={props.type === "number" ? 1 : props.step}
      id={props.id ?? fieldControlId}
    />
  );
}

export function SelectInput(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const fieldControlId = useContext(FieldControlIdContext);
  return <select {...props} id={props.id ?? fieldControlId} />;
}

export function FilterSelectInput(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const fieldControlId = useContext(FieldControlIdContext);
  return (
    <div className="filter-select-control">
      <select {...props} id={props.id ?? fieldControlId} />
      <ChevronDown aria-hidden className="filter-select-control__icon" size={18} />
    </div>
  );
}

export function TextareaInput(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const fieldControlId = useContext(FieldControlIdContext);
  return <textarea {...props} id={props.id ?? fieldControlId} />;
}

export function LoadingState({ label }: Readonly<{ label?: string }>) {
  const { t } = useOptionalAdminI18n();

  return (
    <div className="panel">
      <div className="row">
        <Loader2 aria-hidden size={18} />
        <span>{label ?? t("common.loading.default")}</span>
      </div>
    </div>
  );
}

export function EmptyState({
  title,
  description
}: Readonly<{ title: string; description?: string }>) {
  return (
    <div className="panel">
      <strong>{title}</strong>
      {description ? <span className="muted">{description}</span> : null}
    </div>
  );
}

export function ErrorState({ message }: Readonly<{ message: string }>) {
  const { t, locale } = useOptionalAdminI18n();
  const text = resolveStoredAdminMessage(message, locale);
  if (text === t("common.errors.forbidden") || text === t("popupLeads.errors.forbidden"))
    return <PermissionDenied />;
  return (
    <div className="notice">
      <LocalizedAdminMessage message={message} />
    </div>
  );
}

export function LocalizedAdminMessage({ message }: Readonly<{ message: string }>) {
  const { locale } = useOptionalAdminI18n();
  return <>{resolveStoredAdminMessage(message, locale)}</>;
}

export function Badge({
  children,
  tone = "neutral"
}: Readonly<{ children: ReactNode; tone?: "neutral" | "green" | "orange" }>) {
  return <span className={`badge ${tone === "neutral" ? "" : tone}`}>{children}</span>;
}
