"use client";

import { useOptionalAdminI18n } from "../../../../i18n/admin-i18n-provider";

import type { CustomCodeWrite } from "@taskedin/shared-types-validation";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";

import { LocalizedLanguageSelect } from "../../../../components/localized-field";
import { useFieldLanguage } from "../../../../components/preview-field-language";
import { Button, Field, TextInput } from "../../../../components/ui";
import type { WidgetEditorProps } from "../types";
import { issueMessage } from "../issue-fields";
import {
  canRunCustomCodePreview,
  customCodeByteMeters,
  parseCustomCodeEditorValue,
  toSectionEditorValue,
  updateCustomCodeFrameTitle,
  updateCustomCodeHtml,
  updateCustomCodeJavascriptEnabled,
  updateCustomCodeSharedSource
} from "./custom-code-editor-state";
import {
  CustomCodeAdvancedSettings,
  CustomCodeDiagnostics,
  CustomCodeSafetyGuidance
} from "./custom-code-editor-panels";
import styles from "./custom-code-editor.module.css";

const LazyCodeMirrorField = dynamic(
  () => import("./code-mirror-field").then((module) => module.CodeMirrorField),
  {
    loading: CodeEditorLoading,
    ssr: false
  }
);

function CodeEditorLoading() {
  const { t } = useOptionalAdminI18n();
  return (
    <div className={styles.editorLoading} role="status">
      {t("customCode.loading")}
    </div>
  );
}

type SourceTab = "html" | "css" | "javascript";

const sourceTabs: Array<{ key: SourceTab; label: string }> = [
  { key: "html", label: "HTML" },
  { key: "css", label: "CSS" },
  { key: "javascript", label: "JavaScript" }
];

export function CustomCodeEditor({
  activeTab = "content",
  customCodeDiagnostics = [],
  customCodePreview,
  issues = [],
  onChange,
  onCustomCodePreviewCommand,
  onResetToSaved,
  value
}: WidgetEditorProps) {
  const { locale, t } = useOptionalAdminI18n();
  const [language, setLanguage] = useFieldLanguage(locale);
  const [sourceTab, setSourceTab] = useState<SourceTab>("html");
  const [fullScreen, setFullScreen] = useState(false);
  const activatedIssuePathRef = useRef<string | null>(null);
  const parsed = useMemo(() => parseCustomCodeEditorValue(value), [value]);
  const { draft } = parsed;
  const meters = customCodeByteMeters(draft);
  const localized = language === "ar" ? draft.contentAr : draft.contentEn;
  const localeLabel = t(language === "ar" ? "customCode.langAr" : "customCode.langEn");
  const running = Boolean(customCodePreview?.executeJavaScript);

  const emit = (next: CustomCodeWrite) => onChange(toSectionEditorValue(next, value.status));
  const issueFor = (path: string) =>
    issueMessage(issues, path) ?? parsed.issues.find((issue) => issue.path === path)?.message;

  useEffect(() => {
    const path = issues[0]?.fieldPath;
    if (!path || activatedIssuePathRef.current === path) return;
    activatedIssuePathRef.current = path;
    if (path.startsWith("contentAr.")) setLanguage("ar");
    if (path.startsWith("contentEn.")) setLanguage("en");
    if (path.endsWith(".html")) setSourceTab("html");
    if (path === "config.css") setSourceTab("css");
    if (path === "config.javascript") setSourceTab("javascript");
  }, [issues, setLanguage]);

  return (
    <div className={`${styles.editor}${fullScreen ? ` ${styles.fullScreen}` : ""}`}>
      {parsed.issues.length > 0 ? (
        <section aria-label={t("customCode.validation")} className={styles.validationNotice}>
          <strong>{t("customCode.review")}</strong>
          <ul>
            {parsed.issues.slice(0, 8).map((issue, index) => (
              <li key={`${issue.path}-${index}`}>
                <code>{issue.path}</code>: {issue.message}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {activeTab === "advanced" ? (
        <CustomCodeAdvancedSettings draft={draft} meters={meters} onChange={emit} />
      ) : (
        <>
          <header className={styles.workspaceHeading}>
            <div>
              <strong>{t("customCode.title")}</strong>
              <span>{t("customCode.scope", { language: localeLabel })}</span>
              <span
                className={running ? styles.runningStatus : styles.stoppedStatus}
                data-custom-code-preview-status="true"
              >
                {t(running ? "customCode.running" : "customCode.stopped")}
              </span>
            </div>
            <div className={styles.workspaceActions}>
              <button
                aria-pressed={fullScreen}
                className={styles.fullScreenButton}
                onClick={() => setFullScreen((current) => !current)}
                type="button"
              >
                {t(fullScreen ? "customCode.exit" : "customCode.full")}
              </button>
              <LocalizedLanguageSelect
                label={t("customCode.language")}
                language={language}
                onChange={setLanguage}
              />
            </div>
          </header>

          <Field
            error={issueFor(`${language === "ar" ? "contentAr" : "contentEn"}.frameTitle`)}
            errorId={`custom-code-title-${language}-error`}
            htmlFor={`custom-code-title-${language}`}
            hint={t("customCode.frameHint")}
            label={t("customCode.frameTitle")}
          >
            <TextInput
              aria-describedby={
                issueFor(`${language === "ar" ? "contentAr" : "contentEn"}.frameTitle`)
                  ? `custom-code-title-${language}-error`
                  : undefined
              }
              aria-invalid={
                Boolean(issueFor(`${language === "ar" ? "contentAr" : "contentEn"}.frameTitle`)) ||
                undefined
              }
              aria-label={t("customCode.frameLabel", { language: localeLabel })}
              dir={language === "ar" ? "rtl" : "ltr"}
              id={`custom-code-title-${language}`}
              maxLength={160}
              onChange={(event) =>
                emit(updateCustomCodeFrameTitle(draft, language, event.target.value))
              }
              value={localized.frameTitle}
            />
          </Field>

          <div aria-label={t("customCode.source")} className={styles.sourceTabs} role="tablist">
            {sourceTabs.map((tab) => (
              <button
                aria-controls="custom-code-source-panel"
                aria-selected={sourceTab === tab.key}
                className={sourceTab === tab.key ? styles.activeTab : undefined}
                id={`custom-code-tab-${tab.key}`}
                key={tab.key}
                onClick={() => setSourceTab(tab.key)}
                role="tab"
                type="button"
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div
            aria-labelledby={`custom-code-tab-${sourceTab}`}
            className={styles.sourcePanel}
            id="custom-code-source-panel"
            role="tabpanel"
          >
            {sourceTab === "html" ? (
              <LazyCodeMirrorField
                error={issueFor(`${language === "ar" ? "contentAr" : "contentEn"}.html`)}
                help={t("customCode.htmlHelp", { language: localeLabel })}
                id={`custom-code-html-${language}`}
                key={`html-${language}`}
                label={t("customCode.htmlLabel", { language: localeLabel })}
                language="html"
                onChange={(html) => emit(updateCustomCodeHtml(draft, language, html))}
                value={localized.html}
              />
            ) : null}
            {sourceTab === "css" ? (
              <LazyCodeMirrorField
                error={issueFor("config.css")}
                help={t("customCode.cssHelp")}
                id="custom-code-css"
                label={t("customCode.cssLabel")}
                language="css"
                onChange={(css) => emit(updateCustomCodeSharedSource(draft, "css", css))}
                value={draft.config.css}
              />
            ) : null}
            {sourceTab === "javascript" ? (
              <JavaScriptPanel
                draft={draft}
                error={issueFor("config.javascript")}
                onChange={emit}
                onCommand={(command) => onCustomCodePreviewCommand?.(command)}
                onReset={() => onResetToSaved?.()}
                running={running}
              />
            ) : null}
          </div>

          <CustomCodeDiagnostics entries={customCodeDiagnostics} />
        </>
      )}

      <CustomCodeSafetyGuidance />
    </div>
  );
}

function JavaScriptPanel({
  draft,
  error,
  onChange,
  onCommand,
  onReset,
  running
}: Readonly<{
  draft: CustomCodeWrite;
  error?: string;
  onChange: (draft: CustomCodeWrite) => void;
  onCommand: (command: "run" | "stop" | "reload") => void;
  onReset: () => void;
  running: boolean;
}>) {
  const { t } = useOptionalAdminI18n();
  return (
    <div className={styles.javascriptPanel}>
      <div className={styles.javascriptWarning} role="note">
        {t("customCode.warning")}
      </div>
      <label className={styles.enableToggle}>
        <input
          checked={draft.config.javascriptEnabled}
          onChange={(event) =>
            onChange(updateCustomCodeJavascriptEnabled(draft, event.target.checked))
          }
          type="checkbox"
        />
        {t("customCode.enable")}
      </label>
      <LazyCodeMirrorField
        error={error}
        help={t("customCode.jsHelp")}
        id="custom-code-javascript"
        label={t("customCode.jsLabel")}
        language="javascript"
        onChange={(javascript) =>
          onChange(updateCustomCodeSharedSource(draft, "javascript", javascript))
        }
        value={draft.config.javascript}
      />
      <div className={styles.previewStatus}>
        <div className={styles.previewActions}>
          <Button
            disabled={!canRunCustomCodePreview(draft)}
            onClick={() => onCommand("run")}
            type="button"
          >
            {t("customCode.run")}
          </Button>
          <Button
            disabled={!running}
            onClick={() => onCommand("stop")}
            type="button"
            variant="secondary"
          >
            {t("customCode.stop")}
          </Button>
          <Button onClick={() => onCommand("reload")} type="button" variant="secondary">
            {t("customCode.reload")}
          </Button>
          <Button onClick={onReset} type="button" variant="secondary">
            {t("customCode.reset")}
          </Button>
        </div>
      </div>
    </div>
  );
}
