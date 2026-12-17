"use client";

import { Save } from "lucide-react";
import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { Button, LinkButton, PageHeading } from "../../components/ui";
import { LocalizedLanguageSelect } from "../../components/localized-field";
import {
  PageBreadcrumbProvider,
  usePageBreadcrumbs
} from "../../components/shell/page-breadcrumb-context";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import {
  UnsavedChangesDialog,
  type UnsavedChangesDialogProps
} from "../editor-safety/unsaved-changes-dialog";
import type { StructureKind } from "./structure-shared";
import styles from "./structure.module.css";

export function StructureEditorLayout({
  kind,
  editing,
  busy,
  error,
  canWrite,
  children,
  dialogProps,
  onSubmit,
  onReload,
  language,
  onLanguageChange
}: Readonly<{
  kind: StructureKind;
  editing: boolean;
  busy: boolean;
  error: AdminMessageKey | null;
  canWrite: boolean;
  children: ReactNode;
  dialogProps: UnsavedChangesDialogProps | null;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onReload: () => void;
  language: "ar" | "en";
  onLanguageChange: (language: "ar" | "en") => void;
}>) {
  const { t } = useAdminI18n();
  const crumbs = usePageBreadcrumbs();
  const errorRef = useRef<HTMLDivElement>(null);
  const title = t(
    kind === "navigation"
      ? editing
        ? "structure.edit.navigation"
        : "structure.create.navigation"
      : editing
        ? "structure.edit.footer"
        : "structure.create.footer"
  );
  const formId = `site-${kind}-form`;
  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);
  return (
    <div className={styles.page}>
      <PageBreadcrumbProvider breadcrumbs={[...crumbs, { label: title }]}>
        <PageHeading
          title={title}
          description={t("structure.description")}
          actions={
            <>
              <LocalizedLanguageSelect
                language={language}
                label={t("structure.contentLanguage")}
                onChange={onLanguageChange}
              />
              <LinkButton href={`/site/${kind}`} variant="secondary">
                {t("structure.cancel")}
              </LinkButton>
              {canWrite ? (
                <Button type="submit" form={formId} disabled={busy}>
                  <Save aria-hidden size={17} />
                  {t(busy ? "structure.saving" : "structure.save")}
                </Button>
              ) : null}
            </>
          }
        />
      </PageBreadcrumbProvider>
      {!canWrite ? <div className="notice">{t("structure.readOnly")}</div> : null}
      {error ? (
        <div role="alert" tabIndex={-1} ref={errorRef} className="notice">
          {t(error)}
          {error === "structure.conflict" ? (
            <Button type="button" variant="secondary" onClick={onReload}>
              {t("structure.retry")}
            </Button>
          ) : null}
        </div>
      ) : null}
      <form id={formId} aria-label={title} noValidate onSubmit={onSubmit}>
        <fieldset disabled={busy || !canWrite} className={styles.fieldset}>
          <legend className="sr-only">{title}</legend>
          {children}
        </fieldset>
        {kind === "footer" && canWrite ? (
          <div className={`row ${styles.formActions}`}>
            <Button type="submit" disabled={busy}>
              <Save aria-hidden size={17} />
              {t(busy ? "structure.saving" : "structure.save")}
            </Button>
            <LinkButton href={`/site/${kind}`} variant="secondary">
              {t("structure.cancel")}
            </LinkButton>
          </div>
        ) : null}
      </form>
      {dialogProps ? <UnsavedChangesDialog {...dialogProps} /> : null}
    </div>
  );
}
