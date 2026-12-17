"use client";

import { useEffect, useRef, type ReactNode, type Ref } from "react";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AdminEditorFailure, AdminEditorIssue } from "./editor-issues";
import styles from "./editor-safety.module.css";

export function EditorErrorSummary({
  children,
  failure,
  onIssue,
  summaryRef
}: Readonly<{
  children?: ReactNode;
  failure: AdminEditorFailure;
  onIssue: (issue: AdminEditorIssue) => void;
  summaryRef?: Ref<HTMLDivElement>;
}>) {
  const { t } = useOptionalAdminI18n();
  const localRef = useRef<HTMLDivElement>(null);
  const focusSummary = failure.issues.every((issue) => !isActionableIssue(issue));

  useEffect(() => {
    if (focusSummary) localRef.current?.focus({ preventScroll: true });
  }, [failure, focusSummary]);

  return (
    <div
      className={styles.summary}
      data-editor-summary-focus={focusSummary ? "true" : undefined}
      ref={(node) => {
        localRef.current = node;
        assignRef(summaryRef, node);
      }}
      role="alert"
      tabIndex={-1}
    >
      <strong className={styles.title}>{failure.title}</strong>
      <p>{failure.message}</p>
      {failure.issues.length ? (
        <>
          <p className={styles.issueCount}>
            {t("common.editorSafety.issueCount", { count: failure.issues.length })}
          </p>
          <ul className={styles.issueList}>
            {failure.issues.map((issue, index) => {
              const issueId = `editor-issue-${index}`;
              return (
                <li key={issueId}>
                  {isActionableIssue(issue) ? (
                    <button
                      aria-label={t("common.editorSafety.openIssue", {
                        issue: issue.message
                      })}
                      className={styles.issueButton}
                      data-editor-issue-id={issueId}
                      onClick={() => onIssue(issue)}
                      type="button"
                    >
                      <span>{issue.message}</span>
                      {issue.fieldPath ? (
                        <bdi className={styles.path}>{issue.fieldPath}</bdi>
                      ) : null}
                    </button>
                  ) : (
                    <span data-editor-issue-id={issueId}>{issue.message}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : null}
      {children}
    </div>
  );
}

export function isActionableIssue(issue: AdminEditorIssue): boolean {
  return Boolean(
    issue.fieldId || issue.fieldPath || issue.sectionId || issue.sectionKey || issue.panel
  );
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") ref(value);
  else if (ref) ref.current = value;
}
