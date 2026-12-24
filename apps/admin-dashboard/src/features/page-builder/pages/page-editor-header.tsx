"use client";

import { ArrowLeft, ArrowRight, Eye, Save, Send, Undo2 } from "lucide-react";
import Link from "next/link";

import { BidiUrl } from "../../../components/bidi-isolate";
import { GlobalTooltip } from "../../../components/global-tooltip";
import { Badge, Button } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { CmsPage } from "../../../lib/types";
import {
  localizedPageTitle,
  pageBuilderStatusLabel,
  pagePurposeLabel,
  secondaryTitle
} from "../page-builder-localization";
import { compositionTemplateLabel } from "./page-state";
import { pageListScope, scopePaths } from "./editorial-paths";

export function PageSaveButton({
  isWorking,
  canPublish = false,
  canSave = false
}: Readonly<{ isWorking: boolean; canPublish?: boolean; canSave?: boolean }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <>
      <Button
        variant="secondary"
        disabled={isWorking || !canSave}
        form="page-details-form"
        type="submit"
        aria-label={t("pageBuilder.actions.draft")}
        title={t("pageBuilder.actions.draft")}
        value="draft"
      >
        <Save aria-hidden size={17} />
        <span>{t("pageBuilder.actions.draft")}</span>
      </Button>
      {canPublish && (
        <Button
          disabled={isWorking || !canSave}
          form="page-details-form"
          type="submit"
          aria-label={t("pageBuilder.actions.publishChanges")}
          title={t("pageBuilder.actions.publishChanges")}
          value="publish"
        >
          <Send aria-hidden size={17} />
          <span>{t("pageBuilder.actions.publishChanges")}</span>
        </Button>
      )}
    </>
  );
}

export function PageEditorHeader({
  canPublish = true,
  isDirty,
  canSave = isDirty,
  isWorking,
  hasDraft,
  onUnpublish,
  page,
  onPreview,
  previewing
}: Readonly<{
  canPublish?: boolean;
  canSave?: boolean;
  isDirty: boolean;
  isWorking: boolean;
  hasDraft?: boolean;
  onPublish?: () => void;
  onUnpublish: () => void;
  page: CmsPage;
  onPreview: () => void;
  previewing?: boolean;
}>) {
  const translator = useOptionalAdminI18n();
  const { direction, locale, t } = translator;
  const isPublished = page.status === "PUBLISHED";
  const title = localizedPageTitle(page, locale);

  return (
    <header className="page-editor-header" data-page-editor-header="true">
      <div className="page-editor-header__identity">
        <GlobalTooltip content={t("pageBuilder.page.header.back")}>
          <Link
            aria-label={t("pageBuilder.page.header.back")}
            className="page-editor-back"
            href={scopePaths[pageListScope(page.purpose)]}
          >
            {direction === "rtl" ? (
              <ArrowRight aria-hidden size={19} />
            ) : (
              <ArrowLeft aria-hidden size={19} />
            )}
          </Link>
        </GlobalTooltip>
        <div className="page-editor-header__copy">
          <div className="page-editor-header__title-row">
            <h1>{title}</h1>
            <span
              className="page-editor-header__secondary-title"
              dir={locale === "ar" ? "ltr" : "rtl"}
              lang={locale === "ar" ? "en" : "ar"}
            >
              {secondaryTitle(page, locale)}
            </span>
            <Badge tone={isPublished ? "green" : "orange"}>
              {pageBuilderStatusLabel(page.status, translator)}
            </Badge>
            {page.purpose === "BLOG_POST" && !isPublished && page.scheduledAt && (
              <Badge tone="orange">{t("content.editorial.scheduled")}</Badge>
            )}
            <span className="page-editor-header__template-badge">
              <Badge>{compositionTemplateLabel(page, translator)}</Badge>
            </span>
            {isDirty ? (
              <span className="page-editor-unsaved">{t("pageBuilder.page.header.unsaved")}</span>
            ) : null}
          </div>
          <p className="page-editor-header__subtitle">
            <BidiUrl>{`/${locale === "ar" ? page.slugAr : page.slugEn}`}</BidiUrl> ·{" "}
            {page.purpose
              ? pagePurposeLabel(page.purpose, translator)
              : t("pages.form.purpose.unavailable")}
          </p>
        </div>
      </div>
      <div className="page-editor-header__actions">
        <GlobalTooltip content={t("pageBuilder.page.preview.private")}>
          <button
            aria-label={t("pageBuilder.actions.previewPage")}
            aria-busy={previewing}
            className="button secondary"
            disabled={isWorking || previewing}
            onClick={onPreview}
            type="button"
          >
            <Eye aria-hidden size={17} />
            <span>{t("pages.actions.preview")}</span>
          </button>
        </GlobalTooltip>
        <PageSaveButton isWorking={isWorking} canSave={canSave} canPublish={canPublish} />
        {canPublish && isPublished && !hasDraft && (
          <GlobalTooltip content={t("pageBuilder.actions.unpublishPage")}>
            <Button
              aria-label={t("pageBuilder.actions.unpublishPage")}
              disabled={isWorking || isDirty}
              onClick={onUnpublish}
              type="button"
              variant="secondary"
            >
              <Undo2 aria-hidden size={17} />
              <span>{t("pages.actions.unpublish")}</span>
            </Button>
          </GlobalTooltip>
        )}
      </div>
    </header>
  );
}
