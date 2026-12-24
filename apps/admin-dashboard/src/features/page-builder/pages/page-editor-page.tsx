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
import type { BlockSummary, TemplateSummary } from "../types";
import { loadActiveBlocks } from "../blocks/block-options";
import { usePrivatePagePreview } from "./use-private-page-preview";
import { PageCompositionEditor } from "./page-composition-editor";
import { pageFormInitial } from "./page-editor-adapter";
import { DraftNotice } from "../draft-notice";
import { sectionFailure, restorePage, type WorkingCopy } from "../editorial-draft";
import { pageToCompositionOwner } from "./page-editor-adapter";
import { pageSaveInput } from "./page-save-input";
import { featureValidationKey, type FeatureDraft } from "../../../components/admin/feature-pages";
import { validatePageDrafts } from "./page-save-validation";
import { copyTemplate } from "../composition-editor/local-sections";
import { PageEditorHeader } from "./page-editor-header";

import { mapPageEditorFailure } from "../../../components/pages/page-form-validation";
import { hasPermission } from "../../../lib/rbac";
import { BlogPageSettings } from "./blog-page-settings";
import { publicationError } from "../../../components/admin/blog-post-form";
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
  const writable = hasPermission(staff, "pages.write");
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
  const [copy, setCopy] = useState<WorkingCopy>({ version: 0 });
  const [epoch, setEpoch] = useState(0);
  const [replacement, setReplacement] = useState<string>();
  const featureRef = useRef<FeatureDraft>(undefined);
  const preview = usePrivatePagePreview(page, draftsRef, copy);
  const [isLoading, setIsLoading] = useState(true);
  const [isWorking, setIsWorking] = useState(false);
  const [metadataDirty, setMetadataDirty] = useState(false);
  const [editorialDirty, setEditorialDirty] = useState(false);
  const [sectionDirtySources, setSectionDirtySources] = useState<readonly EditorDirtySource[]>([]);
  const canSavePage =
    editorialDirty ||
    !!copy.version ||
    page?.status === "DRAFT" ||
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
                scope === "blogs" ? "content.editorial.blogListing" : "content.features.card.title"
              )
            }
          ]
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
    const [previewData, pageList, templateData, blockData, siteSettings, draft] = await Promise.all(
      [
        api.previewPage(pageId),
        api.pageOptions(),
        canReadTemplates ? loadAvailableTemplates(api.pageBuilder) : [],
        canEditSections ? loadActiveBlocks(api.pageBuilder) : [],
        canReadSettings ? api.siteSettings().catch(() => null) : null,
        writable
          ? api.get<WorkingCopy>(`/cms/pages/${pageId}/editorial`)
          : ({ version: 0 } as WorkingCopy)
      ]
    );
    const restored =
      draft.payload && draft.payload.ownerVersion !== previewData.page.version
        ? previewData.page
        : await restorePage(api, previewData.page, draft);
    setCopy(draft);
    setPage(restored);
    setReplacement(draft.payload?.replaceWith);
    setPreviewMedia([...previewData.media, ...(draft.media ?? [])]);
    setSectionDirtySources([]);
    setMetadataDirty(false);
    setEditorialDirty(false);
    setEpoch((n) => n + 1);
    setPages(pageList.filter((candidate) => candidate.id !== pageId));
    setTemplates(templateData);
    setBlocks(blockData);
    if (siteSettings?.defaultLanguage) {
      setDefaultLanguage(siteSettings.defaultLanguage.toLowerCase() as "ar" | "en");
    }
    setIsLoading(false);
  }, [api, canEditSections, canReadSettings, canReadTemplates, pageId, writable]);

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

  async function savePage(
    value: PageFormValue,
    saveMetadata: boolean,
    intent: "draft" | "publish" = "draft"
  ): Promise<void | false> {
    if (!page) return false;
    const dateError = publicationError(preview.blogRef.current);
    if (dateError) {
      notify({ title: t(dateError), tone: "error" });
      return false;
    }
    const handle = draftsRef.current;
    const issues = validatePageDrafts(handle?.pending ?? [], translator);
    if (issues.length) {
      showFailure({
        title: t("pages.validation.saveTitle"),
        message: t("pageBuilder.page.save.review"),
        issues
      });
      return false;
    }
    const feature = featureRef.current;
    if (feature && editorialDirty) {
      const error = featureValidationKey(feature, value, true);
      if (error) {
        notify({ title: t(error), tone: "error" });
        return false;
      }
    }
    setFailure(null);
    try {
      await api.post(
        `/cms/pages/${pageId}/editorial`,
        pageSaveInput({
          value,
          page,
          handle,
          copy,
          replacement,
          intent,
          feature: editorialDirty ? feature : undefined,
          blog: preview.blogRef.current,
          saveMetadata
        })
      );
    } catch (error) {
      const failure = sectionFailure(error, handle, translator);
      if (!failure) throw error;
      showFailure(failure);
      return false;
    }
    await load();
    notify({
      title: t(
        intent === "publish" ? "pageBuilder.page.publishedChanges" : "pageBuilder.page.unpublished"
      ),
      tone: "success"
    });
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

  if (copy.payload && copy.payload.ownerVersion !== page.version)
    return <DraftNotice stale copy={copy} reload={load} path={`/cms/pages/${pageId}/editorial`} />;

  const canPublish =
    hasPermission(staff, "pages.publish") &&
    (scope === "general" || hasPermission(staff, domain + ".publish"));

  return (
    <div className="page-editor-shell">
      <div className="page-editor-overview">
        <PageEditorHeader
          canPublish={canPublish}
          hasDraft={!!copy.version}
          canSave={canSavePage}
          isDirty={dirtySources.length > 0}
          isWorking={isWorking}
          onUnpublish={() => void runPageAction("save", () => api.unpublishPage(pageId))}
          page={page}
          onPreview={preview.open}
          previewing={preview.busy}
        />

        {failure ? <EditorErrorSummary failure={failure} onIssue={requestIssue} /> : null}

        {(!!copy.version || page.status === "DRAFT") && (
          <DraftNotice
            copy={copy}
            disabled={isWorking || dirtySources.length > 0}
            reload={load}
            path={`/cms/pages/${pageId}/editorial`}
          />
        )}
        <PageForm
          key={`details-${epoch}`}
          renderBesideBasic={
            scope === "features"
              ? () => (
                  <FeaturePageSettings
                    draftRef={featureRef}
                    copy={copy}
                    pageId={pageId}
                    titles={page}
                    onDirtyChange={setEditorialDirty}
                  />
                )
              : undefined
          }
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
                const template = await api.pageBuilder.template(templateId);
                const handle = draftsRef.current;
                if (!handle?.rows || !handle.stage) throw new Error("Editor is unavailable");
                const added = copyTemplate(template, pageToCompositionOwner(page));
                const next = mode === "REPLACE" ? added : [...handle.rows, ...added];
                handle.stage(next, added[0]?.id ?? "");
                setReplacement(mode === "REPLACE" ? template.id : undefined);
                setPreviewMedia((current) => [...current, ...template.previewMedia]);
              }}
            />
          }
          showSubmitButton={false}
          showStatus={false}
          submitLabel={t("pageBuilder.actions.savePage")}
          templateMode="readonly"
          templates={templates}
        />
        {scope === "blogs" && (
          <BlogPageSettings
            key={`blog-${epoch}`}
            copy={copy}
            draftRef={preview.blogRef}
            page={page}
            refreshPage={refreshPage}
            blocked={isWorking || metadataDirty || sectionDirtySources.length > 0}
            onDirtyChange={setEditorialDirty}
          />
        )}
      </div>
      {canEditSections && (
        <PageCompositionEditor
          key={`blocks-${epoch}`}
          canPublish={canPublish}
          canSave={canSavePage}
          blocks={blocks}
          draftsRef={draftsRef}
          isWorking={isWorking}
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
