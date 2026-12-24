"use client";

import { SlidersHorizontal } from "lucide-react";
import { EditorPanel } from "../../components/editor-panel";
import type { CmsDestinationOptions } from "../../components/cta/use-cms-destination-options";
import type { LocalizedFieldLanguage } from "../../components/localized-field";
import { Field, SelectInput, TextInput } from "../../components/ui";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { PopupEditorIssue } from "./popup-editor-errors";
import type { PopupFormState } from "./popup-editor-state";
import { PopupOverlapNotice } from "./popup-overlap-notice";
import { PopupOverviewFields } from "./popup-overview-fields";
import { PopupTargetingFields } from "./popup-targeting-fields";
import type { PopupTargetConflict } from "./types";
import styles from "./popup-editor.module.css";

export function PopupGlobalSettings({
  conflictError,
  conflicts,
  disabled = false,
  isCheckingConflicts,
  isWorking = false,
  issues = [],
  language,
  onChange,
  onLanguageChange,
  onOpenChange,
  open,
  options,
  persisted,
  value
}: Readonly<{
  conflictError?: string | null;
  conflicts: PopupTargetConflict[];
  disabled?: boolean;
  isCheckingConflicts: boolean;
  isWorking?: boolean;
  issues?: PopupEditorIssue[];
  language: LocalizedFieldLanguage;
  onChange: (value: PopupFormState) => void;
  onLanguageChange: (language: LocalizedFieldLanguage) => void;
  onOpenChange: (open: boolean) => void;
  open: boolean;
  options: CmsDestinationOptions;
  persisted: boolean;
  value: PopupFormState;
}>) {
  const { t } = useOptionalAdminI18n();
  const delayError = issueMessage(issues, "popup-delay");
  const percentError = issueMessage(issues, "popup-scroll-percent");
  const priorityError = issueMessage(issues, "popup-priority");

  return (
    <>
      <EditorPanel
        icon={SlidersHorizontal}
        id="popup-global-settings"
        title={t("popups.global.title")}
        description={t("popups.global.description")}
        defaultOpen={open}
        onOpenChange={onOpenChange}
      >
        <fieldset className={styles.globalSettingsBody} disabled={disabled || isWorking}>
          <div className={styles.globalColumn}>
            <PopupOverviewFields
              issues={issues}
              language={language}
              onChange={onChange}
              onLanguageChange={onLanguageChange}
              persisted={persisted}
              value={value}
            />
            <div className={styles.grid}>
              <Field
                htmlFor="popup-trigger"
                label={t("popups.trigger.label")}
                hint={value.triggerMode === "DELAY" ? undefined : t("popups.trigger.scrollHint")}
              >
                <SelectInput
                  id="popup-trigger"
                  value={value.triggerMode}
                  onChange={(event) =>
                    onChange({
                      ...value,
                      triggerMode: event.target.value as PopupFormState["triggerMode"]
                    })
                  }
                >
                  <option value="DELAY">{t("popups.trigger.delay")}</option>
                  <option value="HALFWAY">{t("popups.trigger.middle")}</option>
                  <option value="NEAR_END">{t("popups.trigger.nearEnd")}</option>
                  <option value="CUSTOM">{t("popups.trigger.custom")}</option>
                </SelectInput>
              </Field>
              {value.triggerMode === "CUSTOM" ? (
                <Field
                  error={percentError}
                  errorId="popup-scroll-percent-error"
                  htmlFor="popup-scroll-percent"
                  label={t("popups.trigger.percent")}
                >
                  <TextInput
                    aria-describedby={percentError ? "popup-scroll-percent-error" : undefined}
                    aria-invalid={Boolean(percentError) || undefined}
                    id="popup-scroll-percent"
                    min={1}
                    max={100}
                    step={1}
                    type="number"
                    onChange={(event) =>
                      onChange({ ...value, scrollPercent: event.target.valueAsNumber })
                    }
                    value={Number.isFinite(value.scrollPercent) ? value.scrollPercent : ""}
                  />
                </Field>
              ) : null}
              {value.triggerMode === "DELAY" ? (
                <Field
                  error={delayError}
                  errorId="popup-delay-error"
                  htmlFor="popup-delay"
                  hint={t("popups.global.appearanceDelayHint")}
                  label={t("popups.global.appearanceDelay")}
                >
                  <TextInput
                    aria-describedby={delayError ? "popup-delay-error" : undefined}
                    aria-invalid={Boolean(delayError) || undefined}
                    id="popup-delay"
                    max={60}
                    min={0}
                    onChange={(event) =>
                      onChange({ ...value, delaySeconds: Number(event.target.value) })
                    }
                    step="1"
                    type="number"
                    value={value.delaySeconds}
                  />
                </Field>
              ) : null}
              <Field
                error={priorityError}
                errorId="popup-priority-error"
                htmlFor="popup-priority"
                hint={t("popups.global.legacyPriorityHint")}
                label={t("popups.global.legacyPriority")}
              >
                <TextInput
                  aria-describedby={priorityError ? "popup-priority-error" : undefined}
                  aria-invalid={Boolean(priorityError) || undefined}
                  id="popup-priority"
                  max={1000}
                  min={0}
                  onChange={(event) => onChange({ ...value, priority: Number(event.target.value) })}
                  step={1}
                  type="number"
                  value={value.priority}
                />
              </Field>
            </div>
          </div>
          <div className={styles.globalColumn}>
            <PopupTargetingFields
              issues={issues}
              onChange={onChange}
              pages={options.pages}
              value={value}
            />
          </div>
        </fieldset>
        {isCheckingConflicts ? <p role="status">{t("popups.target.checking")}</p> : null}
      </EditorPanel>
      <PopupOverlapNotice conflicts={conflicts} error={conflictError} />
    </>
  );
}

function issueMessage(issues: readonly PopupEditorIssue[], fieldId: string) {
  return issues.find((issue) => issue.fieldId === fieldId)?.message;
}
