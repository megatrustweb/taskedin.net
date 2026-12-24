"use client";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import type { LocalizedFieldLanguage } from "../../components/localized-field";
import { AdminContentSkeleton } from "../../components/shell/admin-content-skeleton";
import { useSnackbar } from "../../components/snackbar-provider";
import { ErrorState } from "../../components/ui";
import { EditorTargetProvider } from "../editor-safety/editor-target-registry";
import { UnsavedChangesDialog } from "../editor-safety/unsaved-changes-dialog";
import { useEditorNavigationGuard } from "../editor-safety/use-editor-navigation-guard";
import { useVisualHistory } from "../editor-safety/visual-history";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { popupCopyNames } from "./popup-copy-name";
import { PopupDeleteDialog } from "./popup-delete-dialog";
import { PopupEditorErrorSummary } from "./popup-editor-error-summary";
import { mapPopupValidationIssues, type PopupEditorIssue } from "./popup-editor-errors";
import type { PopupInspectorSection } from "./popup-editor-form";
import { PopupEditorHeader } from "./popup-editor-header";
import {
  emptyPopupEditorOptions,
  emptyPopupPreviewResources,
  loadPopupEditorData,
  usePopupResourceAccess
} from "./popup-editor-load";
import {
  createEmptyPopupForm,
  isPopupFormDirty,
  popupDetailToForm,
  popupFormIssues,
  popupFormToWriteInput,
  type PopupFormState
} from "./popup-editor-state";
import { PopupGlobalSettings } from "./popup-global-settings";
import { savePopupPreviewDraft } from "./popup-preview-draft";
import { PopupVisualEditor } from "./popup-visual-editor";
import type { PopupCampaignDetail, PopupTypeDefaults } from "./types";
import { popupTypeSnapshot, selectNewPopupType } from "./popup-types-state";
import { usePopupEditorFailure } from "./use-popup-editor-failure";
import { usePopupTargetConflicts } from "./use-popup-target-conflicts";
import { usePopupIssueNavigation } from "./use-popup-issue-navigation";
import { usePopupStaticTargets } from "./popup-editor-targets";
import styles from "./popup-editor.module.css";
import { popupActionFeedbackKey, type PopupLifecycleAction } from "./popup-localization";

type EditorProps = Readonly<
  | { popupId?: string; defaultKind?: never }
  | { popupId?: never; defaultKind: PopupFormState["kind"] }
>;
export function PopupEditorPage(props: EditorProps) {
  return (
    <EditorTargetProvider>
      <PopupEditorPageContent key={props.popupId ?? props.defaultKind ?? "new"} {...props} />
    </EditorTargetProvider>
  );
}

function PopupEditorPageContent({ popupId, defaultKind }: EditorProps) {
  usePopupStaticTargets();
  const { api, staff } = useAuth();
  const access = usePopupResourceAccess(staff);
  const i18n = useOptionalAdminI18n();
  const { locale, t } = i18n;
  const { notify } = useSnackbar();
  const router = useRouter();
  const [popup, setPopup] = useState<PopupCampaignDetail | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [form, setForm] = useState<PopupFormState>(() => createEmptyPopupForm());
  const [saved, setSaved] = useState<PopupFormState>(() => createEmptyPopupForm());
  const [types, setTypes] = useState<PopupTypeDefaults[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isWorking, setIsWorking] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const { clearFailure, consumeError, failure, serverConflicts, setFailure, setServerConflicts } =
    usePopupEditorFailure(i18n);
  const [options, setOptions] = useState(emptyPopupEditorOptions);
  const [previewResources, setPreviewResources] = useState(emptyPopupPreviewResources);
  const [globalOpen, setGlobalOpen] = useState(!popupId);
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [inspectorSection, setInspectorSection] = useState<PopupInspectorSection>("content");
  const [language, setLanguage] = useState<LocalizedFieldLanguage>(locale);
  const [previewLanguage, setPreviewLanguage] = useState<LocalizedFieldLanguage>(locale);
  const canWrite = !isLoading && hasPermission(staff, "popups.write");
  const canPublish = hasPermission(staff, "popups.publish");
  const canReadForms = hasPermission(staff, "popup_leads.read");
  const isDirty = isPopupFormDirty(form, saved);
  const history = useVisualHistory<{
    form: PopupFormState;
    language: LocalizedFieldLanguage;
    section: PopupInspectorSection;
    global: boolean;
  }>(
    `popup:${staff?.id}:${popupId ?? defaultKind ?? popup?.id ?? "new"}:${canWrite}`,
    (entry) => {
      clearFailure();
      setLanguage(entry.language);
      setPreviewLanguage(entry.language);
      setInspectorSection(entry.section);
      if (entry.global) setGlobalOpen(true);
      else setInspectorOpen(true);
      setForm(entry.form);
    },
    !canWrite || isWorking
  );
  const clearHistory = history.clear;
  const navigationGuard = useEditorNavigationGuard(
    isDirty ? [{ dirty: true, id: "popup", label: t("popups.unsaved.dirtySource") }] : []
  );
  const targetConflicts = usePopupTargetConflicts({
    api: api.popups,
    enabled: !isLoading && !defaultKind && !loadError,
    revision: popup?.version,
    campaignId: popup?.id,
    targetMode: form.targetMode,
    targetPageIds: form.targetPageIds
  });
  const visibleConflicts = serverConflicts.length ? serverConflicts : targetConflicts.conflicts;

  const navigateToIssue = usePopupIssueNavigation({
    setGlobalOpen,
    setInspectorOpen,
    setInspectorSection,
    setLanguage
  });
  const requestIssue = useCallback(
    (issue: PopupEditorIssue) => void navigateToIssue(issue),
    [navigateToIssue]
  );

  useEffect(() => {
    const issue = failure?.issues[0];
    if (issue) requestIssue(issue);
  }, [failure, requestIssue]);

  useEffect(() => {
    let active = true;
    void loadPopupEditorData(api, access, popupId)
      .then((data) => {
        if (!active) return;
        const next = data.detail
          ? popupDetailToForm(data.detail)
          : popupTypeSnapshot(data.types, defaultKind ?? "OFFER");
        setPopup(data.detail);
        clearHistory();
        setTypes(data.types);
        setForm(next);
        setSaved(next);
        setOptions(data.options);
        setPreviewResources(data.previewResources);
      })
      .catch((reason) => {
        if (active)
          setLoadError(
            localizeAdminError(
              reason,
              i18n,
              defaultKind ? "popups.types.loadError" : "popups.errors.loadEditor"
            )
          );
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [access, api, clearHistory, defaultKind, i18n, popupId]);

  async function save() {
    if (!canWrite || isWorking) return;
    if (popupId && !popup) return setLoadError(t("popups.errors.loadEditor"));
    setIsWorking(true);
    clearFailure();
    try {
      const input = popupFormToWriteInput(form, defaultKind ?? popup?.kind);
      if (defaultKind) {
        const current = types.find((type) => type.kind === defaultKind);
        if (!current) throw new Error("Missing popup type");
        const result = await api.popups.saveDefaults(defaultKind, {
          expectedVersion: current.version,
          defaults: input
        });
        const next = popupTypeSnapshot([result], defaultKind);
        setTypes([result]);
        setForm(next);
        setSaved(next);
        notify({ title: t("popups.types.saved"), tone: "success" });
        return;
      }
      const result = popupId
        ? await api.popups.update(popupId, { ...input, expectedVersion: popup!.version })
        : await api.popups.create(input);
      const next = popupDetailToForm(result);
      setPopup(result);
      setForm(next);
      setSaved(next);
      notify({
        title: popup ? t("popups.feedback.saved") : t("popups.feedback.created"),
        tone: "success"
      });
      if (!popup) {
        const destination = `/popups/${result.id}`;
        navigationGuard.permitNextNavigation();
        navigationGuard.requestNavigation(() => router.replace(destination), destination);
      }
    } catch (reason) {
      consumeError(reason, popupId || defaultKind ? "save" : "create");
    } finally {
      setIsWorking(false);
    }
  }

  async function lifecycle(action: PopupLifecycleAction) {
    if (!popup || isDirty) return;
    setIsWorking(true);
    clearFailure();
    try {
      if (action === "delete") {
        await api.popups.remove(popup.id, popup.version);
        const destination = "/popups";
        navigationGuard.permitNextNavigation();
        navigationGuard.requestNavigation(() => router.replace(destination), destination);
        return;
      }
      const input = { expectedVersion: popup.version };
      const result =
        action === "activate"
          ? await api.popups.activate(popup.id, input)
          : action === "deactivate"
            ? await api.popups.deactivate(popup.id, input)
            : action === "archive"
              ? await api.popups.archive(popup.id, input)
              : await api.popups.resetDismissal(popup.id, input);
      setPopup(result);
      notify({ title: t(popupActionFeedbackKey(action)), tone: "success" });
    } catch (reason) {
      consumeError(reason, action);
    } finally {
      setIsWorking(false);
    }
  }

  async function duplicate() {
    if (!popup || isDirty) return;
    setIsWorking(true);
    clearFailure();
    try {
      const result = await api.popups.duplicate(popup.id, {
        ...popupCopyNames(popup),
        expectedVersion: popup.version
      });
      notify({ title: t("popups.feedback.duplicated"), tone: "success" });
      const destination = `/popups/${result.id}`;
      navigationGuard.permitNextNavigation();
      navigationGuard.requestNavigation(() => router.push(destination), destination);
    } catch (reason) {
      consumeError(reason, "duplicate");
    } finally {
      setIsWorking(false);
    }
  }

  function preview() {
    if (!popup) return;
    if (!savePopupPreviewDraft(popup.id, popup.publicRevision, form, window.sessionStorage)) {
      const issues = mapPopupValidationIssues(popupFormIssues(form), i18n);
      setFailure({
        title: t("popups.preview.failureTitle"),
        message: t("popups.preview.incomplete"),
        issues
      });
      return;
    }
    const destination = `/popups/${popup.id}/preview`;
    navigationGuard.permitNextNavigation();
    navigationGuard.requestNavigation(() => router.push(destination), destination);
  }

  function changeForm(next: PopupFormState, global = false) {
    if (!canWrite || isWorking) return;
    const switchKind = next.kind !== form.kind;
    if (switchKind && (defaultKind || popupId || popup)) return;
    const value = switchKind ? selectNewPopupType(types, next) : next;
    if (!isPopupFormDirty(value, form)) return;
    const before = { form, global, language, section: inspectorSection };
    history.record(
      before,
      { ...before, form: value, section: switchKind ? "content" : inspectorSection },
      { group: [global ? "global" : inspectorSection, language].join(":"), separate: switchKind }
    );
    setServerConflicts([]);
    if (switchKind) {
      clearFailure();
      setInspectorSection("content");
    }
    setForm(value);
  }

  if (loadError) return <ErrorState message={loadError} />;
  if ((isLoading && (popupId || defaultKind)) || (popupId && !popup))
    return <AdminContentSkeleton variant="template-editor" />;
  return (
    <div className="page-editor-shell" aria-busy={isLoading}>
      <PopupEditorHeader
        defaultsMode={Boolean(defaultKind)}
        canPublish={canPublish}
        canReadForms={canReadForms}
        canWrite={canWrite}
        formName={form.name[locale]}
        isDirty={isDirty}
        isWorking={isWorking}
        onAction={(action) =>
          action === "delete" ? setConfirmDelete(true) : void lifecycle(action)
        }
        onDuplicate={() => void duplicate()}
        onPreview={preview}
        popup={popup}
      />
      {failure ? (
        <PopupEditorErrorSummary
          conflicts={serverConflicts}
          failure={failure}
          onIssue={requestIssue}
        />
      ) : null}
      <form
        {...history.boundaryProps}
        className={styles.pageForm}
        id="popup-editor-form"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <PopupGlobalSettings
          conflictError={targetConflicts.error}
          conflicts={visibleConflicts}
          disabled={!canWrite}
          isCheckingConflicts={targetConflicts.isLoading}
          issues={failure?.issues}
          isWorking={isWorking}
          language={language}
          onChange={(next) => changeForm(next, true)}
          onLanguageChange={setLanguage}
          onOpenChange={setGlobalOpen}
          open={globalOpen}
          options={options}
          persisted={Boolean(popup || defaultKind)}
          value={form}
        />
        <PopupVisualEditor
          campaign={popup}
          historyControls={canWrite ? history.controls : undefined}
          previewLanguage={previewLanguage}
          onPreviewLanguageChange={setPreviewLanguage}
          disabled={!canWrite}
          form={form}
          inspectorOpen={inspectorOpen}
          inspectorSection={inspectorSection}
          issues={failure?.issues}
          isDirty={isDirty}
          isWorking={isWorking}
          language={language}
          onChange={changeForm}
          onInspectorOpenChange={setInspectorOpen}
          onLanguageChange={setLanguage}
          onSectionChange={setInspectorSection}
          options={options}
          resources={previewResources}
        />
      </form>
      {confirmDelete && popup && (
        <PopupDeleteDialog
          popup={popup}
          onClose={() => setConfirmDelete(false)}
          onConfirm={() => void lifecycle("delete")}
        />
      )}
      {navigationGuard.dialogProps ? (
        <UnsavedChangesDialog {...navigationGuard.dialogProps} />
      ) : null}
    </div>
  );
}
