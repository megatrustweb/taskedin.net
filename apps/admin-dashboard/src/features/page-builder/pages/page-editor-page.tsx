"use client";

import { useTrustedPreviewOrigin } from "../composition-editor/preview-origin";
import type { PublicMedia } from "@taskedin/shared-types-validation";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

import { PageForm, type PageFormValue } from "../../../components/pages/page-form";
import { AdminContentSkeleton } from "../../../components/shell/admin-content-skeleton";
import { ErrorState } from "../../../components/ui";
import { useAuth } from "../../../lib/auth-context";
import { useSnackbar } from "../../../components/snackbar-provider";
import { EditorErrorSummary } from "../../editor-safety/editor-error-summary";
import type { AdminEditorFailure, AdminEditorIssue } from "../../editor-safety/editor-issues";
import type { EditorDirtySource } from "../../editor-safety/editor-dirty-state";
import { UnsavedChangesDialog } from "../../editor-safety/unsaved-changes-dialog";
import { useEditorNavigationGuard } from "../../editor-safety/use-editor-navigation-guard";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../../i18n/admin-errors";
import type { CmsPage } from "../../../lib/types";
import type { CompositionDraftHandle } from "../composition-editor/types";
import type { BlockSummary, PageCompositionResponse, TemplateSummary } from "../types";
import { loadActiveBlocks } from "../blocks/block-options";
import { usePrivatePagePreview } from "./use-private-page-preview";
import { PageCompositionEditor } from "./page-composition-editor";
import { mergeCompositionOwner, pageFormInitial } from "./page-editor-adapter";
import { savePageDrafts } from "./page-save";
import { PageEditorHeader } from "./page-editor-header";
import { createPageCompositionCallbacks } from "./page-composition-callbacks";
import { mapPageEditorFailure } from "../../../components/pages/page-form-validation";
import { hasPermission } from "../../../lib/rbac";
import { BlogPageSettings } from "./blog-page-settings";
import { pageEditorHref, pageListScope, type PageListScope } from "./editorial-paths";
import { FeaturePageSettings } from "./feature-page-settings";
import { PageTemplateActions } from "./page-template-actions";
import { loadAvailableTemplates } from "./page-state";

export function mergePageDirtySources(
  metadataDirty: boolean,
  sectionSources: readonly EditorDirtySource[],
  metadataLabel = "Page details"
): readonly EditorDirtySource[] {
  return [
    ...(metadataDirty ? [{ dirty: true, id: "metadata", label: metadataLabel }] : []),
    ...sectionSources
  ];
}

export function PageEditorPage({
  pageId,
  scope = "general"
}: Readonly<{ pageId: string; scope?: PageListScope }>) {
  const { api, staff } = useAuth();
  const router = useRouter();
  const { notify } = useSnackbar();
  const translator = useOptionalAdminI18n();
  const { t } = translator;
  const [page, setPage] = useState<CmsPage | null>(null);
  const [pages, setPages] = useState<CmsPage[]>([]);
  const [templates, setTemplates] = useState<TemplateSummary[]>([]);
  const canReadTemplates = hasPermission(staff, "templates.read");
  const canEditSections =
    hasPermission(staff, "page_builder.write") && hasPermission(staff, "blocks.read");
  const canReadSettings = hasPermission(staff, "settings.read");
  const canApplyTemplates = canReadTemplates && canEditSections;
  const [blocks, setBlocks] = useState<BlockSummary[]>([]);
  const [previewMedia, setPreviewMedia] = useState<PublicMedia[]>([]);
  const previewBaseUrl = useTrustedPreviewOrigin() ?? "";
  const [defaultLanguage, setDefaultLanguage] = useState<"ar" | "en">("ar");
  const [loadError, setLoadError] = useState<string | null>(null);
  const [failure, setFailure] = useState<AdminEditorFailure | null>(null);
  const [issueRequest, setIssueRequest] = useState<{
    issue: AdminEditorIssue;
    token: number;
  } | null>(null);
  const issueTokenRef = useRef(0);
  const draftsRef = useRef<CompositionDraftHandle>(null);
  const preview = usePrivatePagePreview(page, draftsRef);
  const [isLoading, setIsLoading] = useState(true);
  const [isWorking, setIsWorking] = useState(false);
  const [metadataDirty, setMetadataDirty] = useState(false);
  const [editorialDirty, setEditorialDirty] = useState(false);
  const [scheduleDirty, setScheduleDirty] = useState(false);
  const [sectionDirtySources, setSectionDirtySources] = useState<readonly EditorDirtySource[]>([]);
  const canSavePage =
    metadataDirty ||
    sectionDirtySources.some((source) => source.dirty && source.id.startsWith("section:"));
  const dirtySources = mergePageDirtySources(
    metadataDirty,
    [
      ...sectionDirtySources,
      ...(editorialDirty
        ? [
            {
              dirty: true,
              id: "editorial",
              label: t(
                scope === "blogs" ? "content.editorial.blogSettings" : "content.features.card.title"
              )
            }
          ]
        : []),
      ...(scheduleDirty
        ? [{ dirty: true, id: "schedule", label: t("content.editorial.scheduleTitle") }]
        : [])
    ],
    t("pages.form.dirtySource")
  );
  const navigationGuard = useEditorNavigationGuard(dirtySources);
  const checkSlugAvailability = useCallback(
    (slug: string, language: "ar" | "en", excludeId?: string) =>
      api.pageSlugAvailability(slug, language, excludeId),
    [api]
  );

  const refreshPage = useCallback(async () => {
    const previewData = await api.previewPage(pageId);
    setPage(previewData.page);
    setPreviewMedia(previewData.media);
    return previewData.page;
  }, [api, pageId]);

  const load = useCallback(async () => {
    const [previewData, pageList, templateData, blockData, siteSettings] = await Promise.all([
      api.previewPage(pageId),
      api.pageOptions(),
      canReadTemplates ? loadAvailableTemplates(api.pageBuilder) : [],
      canEditSections ? loadActiveBlocks(api.pageBuilder) : [],
      canReadSettings ? api.siteSettings().catch(() => null) : null
    ]);
    setPage(previewData.page);
    setPreviewMedia(previewData.media);
    setPages(pageList.filter((candidate) => candidate.id !== pageId));
    setTemplates(templateData);
    setBlocks(blockData);
    if (siteSettings?.defaultLanguage) {
      setDefaultLanguage(siteSettings.defaultLanguage.toLowerCase() as "ar" | "en");
    }
    setIsLoading(false);
  }, [api, canEditSections, canReadSettings, canReadTemplates, pageId]);

  useEffect(() => {
    void load().catch((loadError: unknown) => {
      setLoadError(localizeAdminError(loadError, translator, "pageBuilder.page.error.loadEditor"));
      setIsLoading(false);
    });
  }, [load]);

  const actualScope = page ? pageListScope(page.purpose) : scope;
  useEffect(() => {
    if (page && actualScope !== scope) router.replace(pageEditorHref(page));
  }, [actualScope, page, router, scope]);

  function showFailure(nextFailure: AdminEditorFailure) {
    setFailure(nextFailure);
    const first = nextFailure.issues[0];
    if (first) requestIssue(first);
  }

  function requestIssue(issue: AdminEditorIssue) {
    issueTokenRef.current += 1;
    setIssueRequest({ issue, token: issueTokenRef.current });
  }

  async function savePage(value: PageFormValue, saveMetadata: boolean): Promise<void | false> {
    const handle = draftsRef.current;
    if (!page || !handle) return false;
    setFailure(null);
    const result = await savePageDrafts({
      api,
      page,
      metadata: saveMetadata ? value : undefined,
      drafts: handle.pending,
      translator
    });
    setPage(result.page);
    if (result.saved.length) handle.acknowledge(result.saved);
    if (result.failure) {
      showFailure(result.failure);
      notify({ title: result.failure.title, message: result.failure.message, tone: "error" });
      if (!result.metadataSaved) return false;
    } else {
      notify({
        title: t(
          result.saved.length || result.metadataSaved
            ? "pageBuilder.page.save.success"
            : "pageBuilder.page.save.unchanged"
        ),
        tone: result.saved.length || result.metadataSaved ? "success" : "info"
      });
    }
  }

  async function mutateComposition(action: () => Promise<PageCompositionResponse>) {
    try {
      setIsWorking(true);
      setFailure(null);
      const result = await action();
      setPage((current) => (current ? mergeCompositionOwner(current, result) : current));
      await refreshPage();
    } catch (actionError) {
      showFailure(mapPageEditorFailure(actionError, "save", translator));
      throw actionError;
    } finally {
      setIsWorking(false);
    }
  }

  async function runPageAction(operation: "publish" | "save", action: () => Promise<unknown>) {
    try {
      setIsWorking(true);
      setFailure(null);
      await action();
      await refreshPage();
    } catch (actionError) {
      showFailure(mapPageEditorFailure(actionError, operation, translator));
    } finally {
      setIsWorking(false);
    }
  }

  if (loadError) return <ErrorState message={loadError} />;
  if (isLoading || !page || actualScope !== scope)
    return <AdminContentSkeleton variant="page-editor" />;
  const domain = scope === "blogs" ? "blog" : "features";
  if (scope !== "general" && !hasPermission(staff, domain + ".read")) {
    return <ErrorState message={t("shell.sidebar.notPermitted")} />;
  }

  const pageVersion = page.version ?? 1;

  return (
    <div className="page-editor-shell">
      <div className="page-editor-overview">
        <PageEditorHeader
          canPublish={
            hasPermission(staff, "pages.publish") &&
            (scope === "general" || hasPermission(staff, domain + ".publish"))
          }
          canSave={canSavePage}
          isDirty={dirtySources.length > 0}
          isWorking={isWorking}
          onPublish={() => void runPageAction("publish", () => api.publishPage(pageId))}
          onUnpublish={() => void runPageAction("save", () => api.unpublishPage(pageId))}
          page={page}
          onPreview={preview.open}
          previewing={preview.busy}
        />

        {failure ? <EditorErrorSummary failure={failure} onIssue={requestIssue} /> : null}

        <details className="page-data-disclosure" id="page-details-disclosure" open>
          <summary>
            <span>
              <strong>{t("pageBuilder.page.data.title")}</strong>
              <small>{t("pageBuilder.page.data.description")}</small>
            </span>
          </summary>
          <PageForm
            draftRef={preview.metadataRef}
            checkSlugAvailability={checkSlugAvailability}
            formId="page-details-form"
            initial={pageFormInitial(page)}
            issueRequest={issueRequest?.issue.sectionId ? null : issueRequest}
            issues={failure?.issues.filter((issue) => !issue.sectionId) ?? []}
            onDirtyChange={setMetadataDirty}
            onErrorNotification={(message) =>
              notify({ title: t("pages.validation.saveTitle"), message, tone: "error" })
            }
            onSubmit={savePage}
            onSubmittingChange={setIsWorking}
            submitDisabled={isWorking || !canSavePage}
            pages={pages}
            defaultLanguage={defaultLanguage}
            pageId={pageId}
            previewPurpose={page.purpose}
            sourceTemplate={
              <PageTemplateActions
                busy={isWorking}
                canApply={canApplyTemplates}
                hasDrafts={dirtySources.length > 0}
                page={page}
                templates={templates}
                onApply={async (templateId, mode) => {
                  await mutateComposition(() =>
                    api.pageBuilder.applyPageTemplate(pageId, {
                      templateId,
                      mode,
                      expectedOwnerVersion: pageVersion
                    })
                  );
                }}
              />
            }
            showSubmitButton={false}
            showStatus={false}
            submitLabel={t("pageBuilder.actions.savePage")}
            templateMode="readonly"
            templates={templates}
          />
        </details>

        {scope === "features" && (
          <FeaturePageSettings pageId={pageId} titles={page} onDirtyChange={setEditorialDirty} />
        )}
        {scope === "blogs" && (
          <BlogPageSettings
            draftRef={preview.blogRef}
            page={page}
            refreshPage={refreshPage}
            blocked={isWorking || metadataDirty || sectionDirtySources.length > 0}
            onDirtyChange={setEditorialDirty}
            onScheduleDirtyChange={setScheduleDirty}
          />
        )}
      </div>
      {canEditSections && (
        <PageCompositionEditor
          canSave={canSavePage}
          blocks={blocks}
          draftsRef={draftsRef}
          isWorking={isWorking}
          callbacks={createPageCompositionCallbacks({
            api,
            mutateComposition,
            page,
            pageId,
            pageVersion,
            translator
          })}
          blockSource={api.pageBuilder}
          issueRequest={issueRequest?.issue.sectionId ? issueRequest : undefined}
          issues={failure?.issues.filter((issue) => Boolean(issue.sectionId)) ?? []}
          page={page}
          onDirtySectionsChange={setSectionDirtySources}
          previewBaseUrl={previewBaseUrl}
          previewMedia={previewMedia}
        />
      )}
      {navigationGuard.dialogProps ? (
        <UnsavedChangesDialog {...navigationGuard.dialogProps} />
      ) : null}
    </div>
  );
}
