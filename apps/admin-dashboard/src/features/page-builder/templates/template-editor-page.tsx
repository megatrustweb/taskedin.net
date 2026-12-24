"use client";

import { useTrustedPreviewOrigin } from "../composition-editor/preview-origin";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { useSnackbar } from "../../../components/snackbar-provider";
import { AdminContentSkeleton } from "../../../components/shell/admin-content-skeleton";
import { ErrorState, LinkButton, PageHeading } from "../../../components/ui";
import type { EditorDirtySource } from "../../editor-safety/editor-dirty-state";
import { EditorErrorSummary } from "../../editor-safety/editor-error-summary";
import type { AdminEditorFailure, AdminEditorIssue } from "../../editor-safety/editor-issues";
import { UnsavedChangesDialog } from "../../editor-safety/unsaved-changes-dialog";
import { useEditorNavigationGuard } from "../../editor-safety/use-editor-navigation-guard";
import { useAuth } from "../../../lib/auth-context";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { createAdminTranslator } from "../../../i18n/translator";

import type { BlockSummary, TemplateDetail } from "../types";
import { loadActiveBlocks } from "../blocks/block-options";
import { localizedTemplateName } from "../page-builder-localization";
import { DraftNotice } from "../draft-notice";
import {
  sectionFailure,
  restoreTemplate,
  serializeRows,
  type WorkingCopy
} from "../editorial-draft";
import type { CompositionDraftHandle } from "../composition-editor/types";
import { TemplateCompositionEditor } from "./template-composition-editor";

import { TemplateIdentity } from "./template-identity";
import { TemplateMetadataForm, type TemplateMetadataValue } from "./template-metadata-form";

const arabicTranslator = createAdminTranslator("ar");
const englishTranslator = createAdminTranslator("en");

export function mergeTemplateDirtySources(
  metadataDirty: boolean,
  sectionSources: readonly EditorDirtySource[],
  metadataLabel = "Template metadata"
): readonly EditorDirtySource[] {
  return [
    ...(metadataDirty ? [{ dirty: true, id: "metadata", label: metadataLabel }] : []),
    ...sectionSources
  ];
}

export function TemplateEditorPage({
  duplicateSourceId,
  templateId
}: Readonly<{ duplicateSourceId?: string; templateId?: string }>) {
  const { api, staff } = useAuth();
  const writable = !!staff?.permissions.includes("templates.write");
  const { notify } = useSnackbar();
  const router = useRouter();
  const translator = useOptionalAdminI18n();
  const { direction, locale, t } = translator;
  const [template, setTemplate] = useState<TemplateDetail | null>(null);
  const [blocks, setBlocks] = useState<BlockSummary[]>([]);
  const previewBaseUrl = useTrustedPreviewOrigin() ?? "";
  const [loadError, setLoadError] = useState<string | null>(null);
  const [failure, setFailure] = useState<AdminEditorFailure | null>(null);
  const [issueRequest, setIssueRequest] = useState<{
    issue: AdminEditorIssue;
    token: number;
  } | null>(null);
  const issueTokenRef = useRef(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [metadataDirty, setMetadataDirty] = useState(false);
  const [sectionDirtySources, setSectionDirtySources] = useState<readonly EditorDirtySource[]>([]);
  const draftsRef = useRef<CompositionDraftHandle>(null);
  const [copy, setCopy] = useState<WorkingCopy>({ version: 0 });
  const sourceId = templateId ?? duplicateSourceId;
  const mode = templateId ? "edit" : duplicateSourceId ? "duplicate" : "create";
  const dirtySources = mergeTemplateDirtySources(
    metadataDirty,
    sectionDirtySources,
    t("pageBuilder.templates.validation.dirtySource")
  );
  const navigationGuard = useEditorNavigationGuard(dirtySources);
  const checkKeyAvailability = useCallback(
    (key: string, excludeId?: string) => api.pageBuilder.templateKeyAvailability(key, excludeId),
    [api]
  );

  const reload = useCallback(async () => {
    if (!templateId) return null;
    const draft: WorkingCopy = writable
      ? await api.get<WorkingCopy>(`/cms/templates/${templateId}/editorial`)
      : { version: 0 };
    const live = await api.pageBuilder.template(templateId);
    const next =
      draft.payload && live.version !== draft.payload.ownerVersion
        ? live
        : await restoreTemplate(api, live, draft);
    setCopy(draft);
    setSectionDirtySources([]);
    setTemplate(next);
    return next;
  }, [api, templateId, writable]);

  useEffect(() => {
    let active = true;
    const templateRequest = templateId
      ? reload()
      : sourceId
        ? api.pageBuilder.template(sourceId)
        : Promise.resolve(null);
    void Promise.all([templateRequest, loadActiveBlocks(api.pageBuilder)])
      .then(([nextTemplate, blockData]) => {
        if (!active) return;
        setTemplate(nextTemplate);
        setBlocks(blockData);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setLoadError(
          localizeAdminError(loadError, translator, "pageBuilder.templates.error.loadEditor")
        );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [api, sourceId, templateId, reload]);

  async function saveMetadata(value: TemplateMetadataValue, intent: "draft" | "publish" = "draft") {
    setIsBusy(true);
    setFailure(null);
    try {
      if (mode === "edit" && template) {
        try {
          await api.post(`/cms/templates/${template.id}/editorial`, {
            ownerVersion: template.version,
            draftId: copy.id,
            draftVersion: copy.version,
            intent,
            template: value,
            sections: serializeRows(draftsRef.current, copy)
          });
        } catch (error) {
          const failure = sectionFailure(error, draftsRef.current, translator);
          if (!failure) throw error;
          showFailure(failure);
          return false as const;
        }
        await reload();
        setMetadataDirty(false);
        notify({
          title: t(
            intent === "publish"
              ? "pageBuilder.page.publishedChanges"
              : "pageBuilder.page.unpublished"
          ),
          tone: "success"
        });
        return;
      }
      const input = {
        key: value.key,
        nameAr: value.nameAr,
        nameEn: value.nameEn,
        descriptionAr: value.descriptionAr,
        descriptionEn: value.descriptionEn,
        purpose: value.purpose
      };
      const created =
        mode === "duplicate" && template
          ? await api.pageBuilder.duplicateTemplate(template.id, {
              ...input,
              expectedVersion: template.version
            })
          : await api.pageBuilder.createTemplate(input);
      if (intent === "publish") {
        try {
          await api.post(`/cms/templates/${created.id}/editorial`, {
            ownerVersion: created.version,
            draftVersion: 0,
            intent
          });
        } catch {
          notify({ title: t("pageBuilder.page.draftFallback"), tone: "error" });
        }
      }
      notify({
        title: t(
          mode === "duplicate"
            ? "pageBuilder.templates.feedback.duplicated"
            : "pageBuilder.templates.feedback.created"
        ),
        message: t("pageBuilder.templates.feedback.createdMessage"),
        tone: "success"
      });
      const destination = `/pages/templates/${created.id}`;
      navigationGuard.permitNextNavigation();
      navigationGuard.requestNavigation(() => router.push(destination), destination);
    } finally {
      setIsBusy(false);
    }
  }

  function requestIssue(issue: AdminEditorIssue) {
    issueTokenRef.current += 1;
    setIssueRequest({ issue, token: issueTokenRef.current });
  }

  function showFailure(nextFailure: AdminEditorFailure) {
    setFailure(nextFailure);
    const first = nextFailure.issues[0];
    if (first) requestIssue(first);
  }

  if (isLoading) {
    return <AdminContentSkeleton variant={mode === "edit" ? "template-editor" : "template-form"} />;
  }
  if (template && copy.payload && copy.payload.ownerVersion !== template.version)
    return (
      <DraftNotice
        stale
        copy={copy}
        reload={reload}
        path={`/cms/templates/${template.id}/editorial`}
      />
    );
  if (sourceId && !template) {
    return <ErrorState message={loadError ?? t("pageBuilder.templates.notFound")} />;
  }

  const pageTitle =
    mode === "create"
      ? t("pageBuilder.actions.createTemplate")
      : mode === "duplicate"
        ? t("pageBuilder.actions.duplicateNamed", {
            name: template
              ? localizedTemplateName(template, locale)
              : t("common.entities.template.one")
          })
        : template
          ? localizedTemplateName(template, locale)
          : t("common.entities.template.one");

  return (
    <div className="template-editor-page">
      <PageHeading
        actions={
          <LinkButton href="/pages/templates" variant="secondary">
            {direction === "rtl" ? (
              <ArrowRight aria-hidden size={17} />
            ) : (
              <ArrowLeft aria-hidden size={17} />
            )}{" "}
            {t("pageBuilder.actions.backToTemplates")}
          </LinkButton>
        }
        description={t("pageBuilder.templates.editor.description")}
        title={pageTitle}
      />
      {loadError ? <ErrorState message={loadError} /> : null}
      {failure ? <EditorErrorSummary failure={failure} onIssue={requestIssue} /> : null}
      {template && mode === "edit" ? <TemplateIdentity template={template} /> : null}
      {mode === "edit" && (copy.version > 0 || template?.status === "DRAFT") && (
        <DraftNotice
          copy={copy}
          disabled={isBusy || dirtySources.length > 0}
          reload={reload}
          path={`/cms/templates/${templateId}/editorial`}
        />
      )}
      <TemplateMetadataForm
        key={`details-${template?.version}-${copy.version}`}
        checkKeyAvailability={checkKeyAvailability}
        initial={metadataInitial(template, mode)}
        isBusy={isBusy}
        issueRequest={issueRequest?.issue.sectionId ? null : issueRequest}
        issues={failure?.issues.filter((issue) => !issue.sectionId) ?? []}
        mode={mode}
        onDirtyChange={setMetadataDirty}
        onFailure={showFailure}
        onSubmit={saveMetadata}
        keyEditable={!template?.isSystem}
        purposeEditable={mode !== "edit" || (template?.pageCount ?? 0) === 0}
        templateId={templateId}
      />
      {template && mode === "edit" ? (
        <TemplateCompositionEditor
          key={`blocks-${template.version}-${copy.version}`}
          draftsRef={draftsRef}
          blocks={blocks}
          issueRequest={issueRequest?.issue.sectionId ? issueRequest : undefined}
          issues={failure?.issues.filter((issue) => Boolean(issue.sectionId)) ?? []}
          blockSource={api.pageBuilder}
          onDirtySectionsChange={setSectionDirtySources}
          previewBaseUrl={previewBaseUrl}
          template={template}
        />
      ) : null}
      {navigationGuard.dialogProps ? (
        <UnsavedChangesDialog {...navigationGuard.dialogProps} />
      ) : null}
    </div>
  );
}

function metadataInitial(
  template: TemplateDetail | null,
  mode: "create" | "duplicate" | "edit"
): Partial<TemplateMetadataValue> | undefined {
  if (!template) return undefined;
  return {
    key: mode === "duplicate" ? `${template.key}_copy` : template.key,
    nameAr:
      mode === "duplicate"
        ? arabicTranslator.t("pageBuilder.templates.duplicateCopy", { name: template.nameAr })
        : template.nameAr,
    nameEn:
      mode === "duplicate"
        ? englishTranslator.t("pageBuilder.templates.duplicateCopy", { name: template.nameEn })
        : template.nameEn,
    descriptionAr: template.descriptionAr ?? "",
    descriptionEn: template.descriptionEn ?? "",
    purpose: template.purpose
  };
}
