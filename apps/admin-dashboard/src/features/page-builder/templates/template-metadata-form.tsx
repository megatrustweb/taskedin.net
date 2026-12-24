"use client";

import { Save } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { pagePurposeValues } from "@taskedin/shared-types-validation";

import { LocalizedField } from "../../../components/localized-field";
import { Button, Field, SelectInput, TextInput } from "../../../components/ui";
import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import type { AdminEditorFailure, AdminEditorIssue } from "../../editor-safety/editor-issues";
import {
  EditorTargetProvider,
  useEditorTargetRegistry
} from "../../editor-safety/editor-target-registry";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { pagePurposeLabel } from "../page-builder-localization";
import type { PagePurpose } from "../types";
import {
  mapTemplateEditorFailure,
  templateIssueMessage,
  validateTemplateMetadata
} from "./template-editor-validation";
import { activateTemplateIssue } from "./template-issue-navigation";
import { templateKeyFromName } from "./template-key";
import { templateMetadataBaseline, type TemplateMetadataValue } from "./template-metadata-value";

export type { TemplateMetadataValue } from "./template-metadata-value";

export interface TemplateIssueRequest {
  issue: AdminEditorIssue;
  token: number;
}

interface TemplateMetadataFormProps {
  initial?: Partial<TemplateMetadataValue>;
  isBusy: boolean;
  mode: "create" | "duplicate" | "edit";
  onSubmit: (value: TemplateMetadataValue, intent?: "draft" | "publish") => Promise<void | false>;
  onDirtyChange?: (dirty: boolean) => void;
  onFailure?: (failure: AdminEditorFailure) => void;
  issues?: readonly AdminEditorIssue[];
  issueRequest?: TemplateIssueRequest | null;
  purposeEditable: boolean;
  keyEditable?: boolean;
  templateId?: string;
  checkKeyAvailability?: (
    key: string,
    excludeId?: string
  ) => Promise<{ available: boolean; key: string }>;
}

export function TemplateMetadataForm(props: Readonly<TemplateMetadataFormProps>) {
  return (
    <EditorTargetProvider>
      <TemplateMetadataFormContent {...props} />
    </EditorTargetProvider>
  );
}
function TemplateMetadataFormContent({
  initial,
  isBusy,
  mode,
  onSubmit,
  onDirtyChange,
  onFailure,
  issues: externalIssues = [],
  issueRequest,
  purposeEditable,
  keyEditable = true,
  templateId,
  checkKeyAvailability
}: Readonly<TemplateMetadataFormProps>) {
  const translator = useOptionalAdminI18n();
  const { locale, t } = translator;
  const [value, setValue] = useState<TemplateMetadataValue>(() =>
    templateMetadataBaseline(initial)
  );
  const baselineRef = useRef(value);
  const [localIssues, setLocalIssues] = useState<readonly AdminEditorIssue[]>([]);
  const [keyManuallyEdited, setKeyManuallyEdited] = useState(mode === "edit");
  const [keyAvailability, setKeyAvailability] = useState<
    "idle" | "checking" | "available" | "taken"
  >("idle");
  const registry = useEditorTargetRegistry();
  const consumedIssueTokenRef = useRef<number | null>(null);
  const visibleIssues = externalIssues.length > 0 ? externalIssues : localIssues;

  useEffect(() => {
    onDirtyChange?.(!sameEditorBaseline(value, baselineRef.current));
  }, [onDirtyChange, value]);

  useEffect(() => {
    if (!issueRequest || consumedIssueTokenRef.current === issueRequest.token) return;
    consumedIssueTokenRef.current = issueRequest.token;
    let active = true;
    void activateTemplateIssue(issueRequest.issue, registry).then(() => {
      if (!active) return;
    });
    return () => {
      active = false;
    };
  }, [issueRequest, registry]);

  useEffect(() => {
    if (!value.key || !checkKeyAvailability) {
      setKeyAvailability("idle");
      return;
    }
    let active = true;
    setKeyAvailability("checking");
    const timeout = window.setTimeout(() => {
      void checkKeyAvailability(value.key, templateId)
        .then((result) => {
          if (!active) return;
          setValue((current) => ({ ...current, key: result.key }));
          setKeyAvailability(result.available ? "available" : "taken");
        })
        .catch(() => {
          if (active) setKeyAvailability("idle");
        });
    }, 350);
    return () => {
      active = false;
      window.clearTimeout(timeout);
    };
  }, [checkKeyAvailability, templateId, value.key]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    try {
      const validationIssues = validateTemplateMetadata(value, translator);
      if (keyAvailability === "taken") {
        validationIssues.unshift({
          code: "TEMPLATE_KEY_EXISTS",
          fieldId: "template-key",
          fieldPath: "key",
          message: t("pageBuilder.templates.form.keyTaken")
        });
      }
      if (validationIssues.length > 0) {
        showFailure({
          title: t("pageBuilder.templates.validation.title"),
          message: t("pageBuilder.templates.validation.review"),
          issues: validationIssues
        });
        return;
      }
      const saved = await onSubmit(
        value,
        (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "publish"
          ? "publish"
          : "draft"
      );
      if (saved === false) return;
      baselineRef.current = value;
      onDirtyChange?.(false);
      setLocalIssues([]);
    } catch (submitError) {
      showFailure(mapTemplateEditorFailure(submitError, translator));
    }
  }

  function showFailure(failure: AdminEditorFailure) {
    setLocalIssues(failure.issues);
    onFailure?.(failure);
  }

  return (
    <form
      id="template-details"
      className="panel template-metadata-form"
      noValidate
      onSubmit={(event) => void submit(event)}
    >
      <div className="page-form-section__heading">
        <div>
          <h2>
            {t(
              mode === "edit"
                ? "pageBuilder.templates.form.metadata"
                : "pageBuilder.templates.form.newMetadata"
            )}
          </h2>
          <p>{t("pageBuilder.templates.form.authorship")}</p>
        </div>
      </div>
      <div className="grid cols-2 template-metadata-identity">
        <LocalizedField
          errors={{
            ar: templateIssueMessage(visibleIssues, "nameAr"),
            en: templateIssueMessage(visibleIssues, "nameEn")
          }}
          id="template-name"
          initialLanguage={locale}
          label={t("pageBuilder.templates.form.name")}
          onChange={(language, next) =>
            setValue((current) => ({
              ...current,
              [language === "ar" ? "nameAr" : "nameEn"]: next,
              ...(!keyManuallyEdited && language === "en" ? { key: templateKeyFromName(next) } : {})
            }))
          }
          required
          value={{ ar: value.nameAr, en: value.nameEn }}
        />
        <Field
          error={
            templateIssueMessage(visibleIssues, "key") ??
            (keyAvailability === "taken" ? t("pageBuilder.templates.form.keyTaken") : undefined)
          }
          htmlFor="template-key"
          hint={
            keyEditable
              ? keyAvailability === "checking"
                ? t("pageBuilder.templates.form.keyChecking")
                : keyAvailability === "available"
                  ? t("pageBuilder.templates.form.keyAvailable")
                  : t("pageBuilder.templates.form.keyGenerated")
              : t("pageBuilder.templates.form.keyLocked")
          }
          label={t("pageBuilder.templates.form.key")}
        >
          <TextInput
            disabled={!keyEditable}
            dir="ltr"
            id="template-key"
            onChange={(event) => {
              setKeyManuallyEdited(true);
              setValue((current) => ({ ...current, key: templateKeyFromName(event.target.value) }));
            }}
            pattern="[A-Za-z0-9_-]+"
            required
            value={value.key}
          />
        </Field>
      </div>
      <LocalizedField
        errors={{
          ar: templateIssueMessage(visibleIssues, "descriptionAr"),
          en: templateIssueMessage(visibleIssues, "descriptionEn")
        }}
        id="template-description"
        kind="formattedText"
        initialLanguage={locale}
        label={t("pageBuilder.templates.form.description")}
        onChange={(language, next) =>
          setValue((current) => ({
            ...current,
            [language === "ar" ? "descriptionAr" : "descriptionEn"]: next
          }))
        }
        value={{ ar: value.descriptionAr, en: value.descriptionEn }}
      />
      <Field
        error={templateIssueMessage(visibleIssues, "purpose")}
        htmlFor="template-purpose"
        hint={
          purposeEditable
            ? t("pageBuilder.templates.form.purposeEditable")
            : t("pageBuilder.templates.form.purposeLocked")
        }
        label={t("pageBuilder.templates.form.purpose")}
      >
        <SelectInput
          disabled={!purposeEditable}
          id="template-purpose"
          onChange={(event) =>
            setValue((current) => ({ ...current, purpose: event.target.value as PagePurpose }))
          }
          value={value.purpose}
        >
          {pagePurposeValues.map((purpose) => (
            <option key={purpose} value={purpose}>
              {pagePurposeLabel(purpose, translator)}
            </option>
          ))}
        </SelectInput>
      </Field>
      <div className="row template-metadata-actions">
        <Button
          variant="secondary"
          disabled={isBusy || keyAvailability === "checking" || keyAvailability === "taken"}
          type="submit"
          value="draft"
        >
          <Save aria-hidden size={17} />
          {t("pageBuilder.actions.draft")}
        </Button>
        <Button
          disabled={isBusy || keyAvailability === "checking" || keyAvailability === "taken"}
          type="submit"
          value="publish"
        >
          {t("pageBuilder.actions.publishChanges")}
        </Button>
      </div>
    </form>
  );
}
