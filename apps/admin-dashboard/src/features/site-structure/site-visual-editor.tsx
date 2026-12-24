"use client";
import { RefreshCcw, Save } from "lucide-react";
import type { HTMLAttributes, ReactNode } from "react";
import { Button, LinkButton, PageHeading } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useEditorNavigationGuard } from "../editor-safety/use-editor-navigation-guard";
import { UnsavedChangesDialog } from "../editor-safety/unsaved-changes-dialog";
import { SitePreview, type SitePreviewProps } from "./site-preview";
import styles from "./site-visual.module.css";

export function SiteVisualEditor({
  children,
  dirty,
  busy,
  canWrite,
  history,
  onSave,
  onReload,
  ...preview
}: Readonly<
  SitePreviewProps & {
    children: ReactNode;
    dirty: boolean;
    busy: boolean;
    canWrite: boolean;
    history: { boundaryProps: HTMLAttributes<HTMLElement>; controls: ReactNode };
    onSave: () => void;
    onReload: () => void;
  }
>) {
  const { t, direction } = useAdminI18n();
  const title = t(preview.kind === "header" ? "structure.shell.header" : "structure.shell.footer");
  const guard = useEditorNavigationGuard([{ id: preview.kind, label: title, dirty }]);
  return (
    <div className={styles.page}>
      <PageHeading
        title={title}
        description={t(
          preview.kind === "header" ? "structure.shell.headerInfo" : "structure.shell.footerInfo"
        )}
        actions={
          <>
            <LinkButton href={"/site/" + preview.kind} variant="secondary">
              {t("structure.cancel")}
            </LinkButton>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => guard.requestNavigation(onReload)}
            >
              <RefreshCcw size={16} aria-hidden />
              {t("structure.retry")}
            </Button>
            {canWrite && (
              <Button type="button" onClick={onSave} disabled={!dirty || busy}>
                <Save size={16} aria-hidden />
                {t(busy ? "structure.saving" : "structure.save")}
              </Button>
            )}
          </>
        }
      />
      {!canWrite && <div className="notice">{t("structure.readOnly")}</div>}
      <section
        {...history.boundaryProps}
        className={styles.workspace}
        data-direction={direction}
        aria-label={t("structure.shell.preview")}
      >
        <SitePreview {...preview} historyControls={canWrite ? history.controls : undefined} />
        <aside className={styles.inspector} aria-label={t("structure.settings")}>
          <div className={styles.heading}>
            <strong>{t("structure.settings")}</strong>
            <span>{preview.language === "ar" ? "العربية" : "English"}</span>
          </div>
          <div className={`visual-section-inspector__body ${styles.body}`}>{children}</div>
          {canWrite && (
            <div className={styles.save}>
              <Button type="button" onClick={onSave} disabled={!dirty || busy}>
                <Save size={16} aria-hidden />
                {t(busy ? "structure.saving" : "structure.save")}
              </Button>
            </div>
          )}
        </aside>
      </section>
      {guard.dialogProps && <UnsavedChangesDialog {...guard.dialogProps} />}
    </div>
  );
}
