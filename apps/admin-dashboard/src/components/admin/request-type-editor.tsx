"use client";

import { useState } from "react";
import { sameEditorBaseline } from "../../features/editor-safety/editor-dirty-state";
import { UnsavedChangesDialog } from "../../features/editor-safety/unsaved-changes-dialog";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { RequestType } from "../../lib/types";
import { AdminDialog } from "../admin-dialog";
import { activateLocalizedFieldTarget, LocalizedField } from "../localized-field";
import { Button, ErrorState, Field, TextInput } from "../ui";
import type { RequestTypeForm } from "./forms-manager-helpers";
import {
  maxDisplayOrder,
  maxKeyLength,
  maxNameLength,
  requestTypeFieldErrors
} from "./request-type-state";
import styles from "./request-type-editor.module.css";

export function RequestTypeEditor({
  item,
  items,
  error,
  busy,
  stale,
  onClose,
  onSave
}: Readonly<{
  item: RequestType | null;
  items: RequestType[];
  error: string | null;
  busy: boolean;
  stale: boolean;
  onClose: () => void;
  onSave: (form: RequestTypeForm) => void;
}>) {
  const { t, locale } = useAdminI18n();
  const title = t(item ? "forms.requestTypes.editor.edit" : "forms.requestTypes.editor.title");
  const [baseline] = useState<RequestTypeForm>(() => ({
    key: item?.key ?? "",
    labelAr: item?.labelAr ?? "",
    labelEn: item?.labelEn ?? "",
    ordering: String(item?.ordering ?? 0)
  }));
  const [form, setForm] = useState(baseline);
  const [language, setLanguage] = useState(locale);
  const [discard, setDiscard] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const dirty = !sameEditorBaseline(form, baseline);
  const errors = requestTypeFieldErrors(form, items, Boolean(item));

  function submit() {
    if (busy || stale || !dirty) return;
    setSubmitted(true);
    if (errors.labelAr || errors.labelEn) {
      const currentError = language === "ar" ? errors.labelAr : errors.labelEn;
      void activateLocalizedFieldTarget({
        baseId: "request-type-name",
        currentLanguage: language,
        language: currentError ? language : errors.labelAr ? "ar" : "en",
        onLanguageChange: setLanguage
      });
    } else if (errors.key || errors.ordering) {
      document.getElementById(errors.key ? "request-type-key" : "request-type-ordering")?.focus();
    } else {
      onSave(form);
    }
  }

  return (
    <>
      <AdminDialog
        open
        title={title}
        description={t("forms.requestTypes.editor.description")}
        isBusy={busy}
        isDirty={dirty}
        onClose={onClose}
        onDiscardRequest={() => setDiscard(true)}
        footer={
          <div className="actions">
            <Button
              disabled={busy}
              onClick={() => (dirty ? setDiscard(true) : onClose())}
              type="button"
              variant="secondary"
            >
              {t("common.actions.cancel")}
            </Button>
            <Button disabled={busy || stale || !dirty} form="request-type-editor" type="submit">
              {t(
                busy
                  ? "forms.requestTypes.actions.saving"
                  : item
                    ? "common.actions.save"
                    : "forms.requestTypes.actions.create"
              )}
            </Button>
          </div>
        }
      >
        <form
          id="request-type-editor"
          className={styles.form}
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          <fieldset className={styles.fields} disabled={busy}>
            <LocalizedField
              id="request-type-name"
              language={language}
              onLanguageChange={setLanguage}
              label={t("forms.requestTypes.fields.label")}
              onChange={(lang, next) =>
                setForm((current) => ({
                  ...current,
                  [lang === "ar" ? "labelAr" : "labelEn"]: next
                }))
              }
              errors={{
                ar: submitted && errors.labelAr ? t(errors.labelAr) : undefined,
                en: submitted && errors.labelEn ? t(errors.labelEn) : undefined
              }}
              required
              maxLength={maxNameLength}
              value={{ ar: form.labelAr, en: form.labelEn }}
            />
            <Field
              htmlFor="request-type-key"
              label={t("forms.requestTypes.fields.key")}
              hint={t(
                item ? "forms.requestTypes.editor.fixedKey" : "forms.requestTypes.editor.keyHint"
              )}
              error={submitted && errors.key ? t(errors.key) : undefined}
              errorId="request-type-key-error"
            >
              <TextInput
                aria-describedby={submitted && errors.key ? "request-type-key-error" : undefined}
                aria-invalid={submitted && errors.key ? true : undefined}
                autoComplete="off"
                dir="ltr"
                name="key"
                maxLength={maxKeyLength}
                onChange={(event) => setForm({ ...form, key: event.target.value })}
                readOnly={Boolean(item)}
                required
                spellCheck={false}
                value={form.key}
              />
            </Field>
            <Field
              htmlFor="request-type-ordering"
              label={t("forms.requestTypes.fields.ordering")}
              error={submitted && errors.ordering ? t(errors.ordering) : undefined}
              errorId="request-type-ordering-error"
            >
              <TextInput
                aria-describedby={
                  submitted && errors.ordering ? "request-type-ordering-error" : undefined
                }
                aria-invalid={submitted && errors.ordering ? true : undefined}
                dir="ltr"
                name="ordering"
                min={0}
                max={maxDisplayOrder}
                step={1}
                onChange={(event) => setForm({ ...form, ordering: event.target.value })}
                required
                type="number"
                value={form.ordering}
              />
            </Field>
          </fieldset>
          {error ? (
            <div role="alert">
              <ErrorState message={error} />
            </div>
          ) : null}
        </form>
      </AdminDialog>
      {discard ? (
        <UnsavedChangesDialog
          dirtySources={[{ id: "request-type-editor", label: title, dirty }]}
          onDiscard={onClose}
          onKeepEditing={() => setDiscard(false)}
        />
      ) : null}
    </>
  );
}
