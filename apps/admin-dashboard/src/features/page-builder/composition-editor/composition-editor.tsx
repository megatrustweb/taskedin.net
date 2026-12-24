"use client";

import { useCompositionDraftHandle } from "./use-composition-draft-handle";
import { sectionActions } from "./local-section-actions";
import { useContext, useEffect, useMemo, useRef, useState } from "react";

import { PreviewFieldLanguage } from "../../../components/preview-field-language";
import { BackgroundClipboard } from "../../../components/widgets/background/background-clipboard";
import { CompositionNotices, SectionDeleteDialog } from "./composition-notices";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../../i18n/admin-errors";
import type { EditorDirtySource } from "../../editor-safety/editor-dirty-state";
import { EditorTargetProvider } from "../../editor-safety/editor-target-registry";
import { VisualHistoryContext } from "../../editor-safety/visual-history";
import { localizedOwnerName } from "../page-builder-localization";
import { BlockPickerDialog, type BlockPickerTarget } from "./block-picker-dialog";
import { hasMixedFeatureLayouts } from "./section-addition";
import { CompositionCollectionContext } from "./composition-collection-context";
import { CompositionMediaContext, useCompositionMedia } from "./composition-media";
import { normalizeSections, reconcileCompositionState } from "./composition-state";
import { PreviewCanvas } from "./preview-canvas";
import {
  editorValueFor,
  toggleVisibilityDraft,
  withSectionDraft,
  withoutSectionDraft
} from "./composition-drafts";
import { countCompositionIssuesBySection } from "./composition-issues";
import { SectionInspector } from "./section-inspector";
import { SectionList } from "./section-list";
import { CompositionWorkspace } from "./composition-workspace";
import { useCustomCodePreview } from "./use-custom-code-preview";
import { useCompositionDirtyReporting } from "./use-composition-dirty-reporting";
import { useSectionDrag } from "./use-section-drag";
import { useCompositionSelection } from "./use-composition-selection";
import { useCompositionHistory } from "./use-composition-history";
import type { CompositionEditorProps, CompositionState, SectionEditorSubject } from "./types";

export function CompositionEditor(props: Readonly<CompositionEditorProps>) {
  const media = useCompositionMedia(props.owner, props.previewMedia);
  return (
    <EditorTargetProvider>
      <CompositionMediaContext.Provider value={media}>
        <BackgroundClipboard key={props.owner.id}>
          <CompositionEditorContent key={props.owner.id} {...props} previewMedia={media.media} />
        </BackgroundClipboard>
      </CompositionMediaContext.Provider>
    </EditorTargetProvider>
  );
}

function CompositionEditorContent({
  blockOptions,
  capabilities,
  defaultNotice,
  dismissibleNotice = false,
  initialSidebarMode = "sections",
  blockSource,
  issues = [],
  issueRequest,
  emptyMessage,
  onAdd,
  onAddMany,
  onAddBefore,
  onDelete,
  onDuplicate,
  onReorder,
  onRestoreStructure,
  onSave,
  onDirtySectionsChange,
  onVisibilityChange,
  owner,
  pageSave,
  previewBaseUrl,
  previewMedia,
  sections,
  showInspectorBack = true,
  title
}: Readonly<CompositionEditorProps>) {
  const translator = useOptionalAdminI18n();
  const { direction, locale, plural, t } = translator;
  const normalized = useMemo(() => normalizeSections(sections), [sections]);
  const [state, setState] = useState<CompositionState>(() => ({
    drafts: {},
    sections: normalized,
    selectedId: normalized[0]?.id ?? ""
  }));
  const customCode = useCustomCodePreview(state.sections);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [collectionDirtySource, setCollectionDirtySource] = useState<EditorDirtySource | null>(
    null
  );
  const [collectionRevision, setCollectionRevision] = useState(0);
  const collectionContext = useMemo(
    () => ({
      setDirtySource: setCollectionDirtySource,
      refreshPreview: () => setCollectionRevision((revision) => revision + 1)
    }),
    []
  );
  const [deleteTarget, setDeleteTarget] = useState<SectionEditorSubject | null>(null);
  const [blockPicker, setBlockPicker] = useState<BlockPickerTarget | null>(null);
  const additions = { onAdd, onAddBefore, onAddMany };
  const { previewImage } = useContext(CompositionMediaContext);
  const boundaryRef = useRef<HTMLElement>(null);
  const selection = useCompositionSelection({
    initialSidebarMode,
    issueRequest,
    sections: state.sections,
    setState
  });
  const {
    activeTab,
    focusRequest,
    openInspector,
    setActiveTab,
    setSidebarMode,
    setSidebarOpen,
    sidebarMode,
    sidebarOpen
  } = selection;
  const history = useCompositionHistory({
    owner,
    selection,
    state,
    setState,
    run,
    onRestoreStructure,
    onVisibilityChange,
    incoming: normalized,
    disabled: Boolean(busyId || deleteTarget || blockPicker || collectionDirtySource?.dirty),
    invalidate: customCode.invalidate
  });
  useEffect(() => {
    setState((current) => reconcileCompositionState(current, normalized));
  }, [normalized]);

  useCompositionDirtyReporting({
    collectionDirtySource,
    drafts: state.drafts,
    structureLabel: state.structureBase ? t("common.history.structure") : undefined,
    locale,
    onDirtySectionsChange,
    sections: state.sections
  });

  const [previewLanguage, setPreviewLanguage] = useState({ language: locale });
  useEffect(() => {
    if (history.languageRequest) setPreviewLanguage(history.languageRequest);
  }, [history.languageRequest]);
  useCompositionDraftHandle({ pageSave, previewLanguage, state, setState, history, customCode });
  const actions = sectionActions({
    pageSave,
    owner,
    onDuplicate,
    onReorder,
    blockSource,
    state,
    run,
    additions,
    history,
    previewImage
  });
  const drag = useSectionDrag(
    state.sections,
    Boolean(capabilities.reorder && (pageSave || onReorder) && !busyId),
    actions.reorder
  );
  const renderedSections = useMemo(
    () =>
      drag.previewSections.map((section) => {
        const draft = state.drafts[section.id];
        return draft ? { ...section, ...draft } : section;
      }),
    [drag.previewSections, state.drafts]
  );
  const selectedSection = state.sections.find((section) => section.id === state.selectedId) ?? null;
  const selectedValue = selectedSection
    ? (state.drafts[selectedSection.id] ?? editorValueFor(selectedSection))
    : null;

  async function run(id: string, action: () => Promise<void>): Promise<boolean> {
    try {
      setBusyId(id);
      setError(null);
      await action();
      return true;
    } catch (actionError) {
      setError(localizeAdminError(actionError, translator, "pageBuilder.composition.error"));
      return false;
    } finally {
      setBusyId("");
    }
  }

  async function saveSelected() {
    if (!onSave || !selectedSection || !selectedValue) return;
    const saved = await run(selectedSection.id, () => onSave(selectedSection, selectedValue));
    if (!saved) return;
    setState((current) => withoutSectionDraft(current, selectedSection.id));
    customCode.command(selectedSection.id, "reset_to_saved");
  }

  function toggleVisibility(section: SectionEditorSubject) {
    if (!capabilities.visibility) return;
    if (pageSave) {
      const toggled = toggleVisibilityDraft(state, section.id);
      const next =
        toggled.drafts[section.id] ??
        editorValueFor(state.sections.find((s) => s.id === section.id) ?? section);
      history.track(section, next, "visibility");
      setState((current) => toggleVisibilityDraft(current, section.id));
    } else if (onVisibilityChange) {
      const visible = section.status !== "ACTIVE";
      const original = editorValueFor(section);
      void run(section.id, () => onVisibilityChange(section, visible)).then((ok) => {
        if (ok) {
          const status = visible ? "ACTIVE" : "DRAFT";
          history.track(section, { ...original, status }, "savedVisibility");
        }
      });
    }
  }

  const subtitle = plural("pageBuilder.composition.subtitle", state.sections.length, {
    owner: localizedOwnerName(owner, locale)
  });
  const editorTitle = title ?? t("pageBuilder.composition.title");

  return (
    <section
      {...history.boundaryProps}
      aria-labelledby="visual-editor-title"
      className="page-visual-editor"
      data-direction={direction}
      ref={boundaryRef}
    >
      <CompositionNotices
        defaultNotice={defaultNotice}
        dismissibleNotice={dismissibleNotice}
        error={error}
      />
      <CompositionWorkspace
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        preview={(openSidebar) => (
          <PreviewCanvas
            historyControls={history.controls}
            languageRequest={history.languageRequest}
            boundaryRef={boundaryRef}
            initialLanguage={previewLanguage.language}
            onOpenSidebar={openSidebar}
            capabilities={capabilities}
            collectionRevision={collectionRevision}
            customCodePreview={customCode.states}
            focusRequest={focusRequest}
            media={previewMedia}
            onLanguageChange={(language) => setPreviewLanguage({ language })}
            onAction={(sectionId, action) => {
              const section = state.sections.find((candidate) => candidate.id === sectionId);
              if (!section) return;
              if (action === "edit") {
                openInspector(section);
                if (window.matchMedia("(max-width: 839px)").matches) openSidebar();
              }
              if (action === "add-before" && capabilities.add) {
                setBlockPicker({ beforeId: section.id, mode: "single" });
              }
              if (action === "duplicate" && capabilities.duplicate && (pageSave || onDuplicate)) {
                actions.duplicate(section);
              }
              if (action === "visibility") toggleVisibility(section);
              if (action === "delete" && capabilities.delete && (pageSave || onDelete))
                setDeleteTarget(section);
            }}
            onCustomCodeDiagnostics={customCode.acceptDiagnostics}
            listMove={drag.listMove}
            onPreviewMove={(activeId, overId) => drag.preview("preview", activeId, overId)}
            onReorder={drag.drop}
            onSelect={(sectionId) => {
              const section = state.sections.find((candidate) => candidate.id === sectionId);
              if (section) openInspector(section);
            }}
            owner={owner}
            previewBaseUrl={previewBaseUrl}
            sections={renderedSections}
            selectedId={state.selectedId}
            subtitle={subtitle}
            title={editorTitle}
          />
        )}
      >
        {sidebarMode === "sections" ? (
          <SectionList
            blockPickerAvailable={Boolean(blockSource)}
            blockOptions={blockOptions}
            busyId={busyId}
            capabilities={capabilities}
            dirtyIds={new Set(Object.keys(state.drafts))}
            issueCounts={countCompositionIssuesBySection(issues)}
            emptyMessage={emptyMessage}
            onDelete={(section) => {
              if (pageSave || onDelete) setDeleteTarget(section);
            }}
            onDuplicate={(section) => {
              if (pageSave || onDuplicate) actions.duplicate(section);
            }}
            onOpen={(section) => openInspector(section, true)}
            onOpenBlockPicker={() => setBlockPicker({ mode: "multiple" })}
            mirroredId={drag.mirroredId}
            onPreviewMove={(activeId, overId) => drag.preview("list", activeId, overId)}
            onReorder={drag.drop}
            onVisibilityChange={toggleVisibility}
            sections={drag.listSections.map((section) => ({
              ...section,
              status: state.drafts[section.id]?.status ?? section.status
            }))}
            selectedId={state.selectedId}
          />
        ) : (
          <CompositionCollectionContext.Provider value={collectionContext}>
            <VisualHistoryContext.Provider value={history}>
              <PreviewFieldLanguage.Provider value={previewLanguage}>
                <SectionInspector
                  activeTab={activeTab}
                  busy={busyId === selectedSection?.id}
                  customCodeDiagnostics={
                    selectedSection ? customCode.diagnosticsFor(selectedSection.id) : undefined
                  }
                  customCodePreview={
                    selectedSection ? customCode.states[selectedSection.id] : undefined
                  }
                  dirty={Boolean(selectedSection && state.drafts[selectedSection.id])}
                  issues={issues.filter(
                    (issue) => !issue.sectionId || issue.sectionId === selectedSection?.id
                  )}
                  onBack={() => setSidebarMode("sections")}
                  onChange={(value) => {
                    if (!selectedSection) return;
                    history.track(selectedSection, value);
                    setState((current) => withSectionDraft(current, selectedSection, value));
                    if (selectedSection.rendererKey === "custom_code") {
                      customCode.invalidate(selectedSection.id);
                    }
                  }}
                  onCustomCodePreviewCommand={(command) => {
                    if (selectedSection) customCode.command(selectedSection.id, command);
                  }}
                  onResetToSaved={() => {
                    if (!selectedSection) return;
                    history.track(selectedSection, editorValueFor(selectedSection), "reset", true);
                    setState((current) => withoutSectionDraft(current, selectedSection.id));
                    customCode.command(selectedSection.id, "reset_to_saved");
                  }}
                  onSave={onSave && !pageSave ? () => void saveSelected() : undefined}
                  section={selectedSection}
                  showBack={showInspectorBack}
                  setActiveTab={setActiveTab}
                  value={selectedValue}
                />
              </PreviewFieldLanguage.Provider>
            </VisualHistoryContext.Provider>
          </CompositionCollectionContext.Provider>
        )}
        {pageSave?.footer}
      </CompositionWorkspace>
      {deleteTarget && (pageSave || onDelete) ? (
        <SectionDeleteDialog
          section={deleteTarget}
          staged={Boolean(pageSave)}
          isBusy={busyId === deleteTarget.id}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            const target = deleteTarget;
            setDeleteTarget(null);
            if (pageSave) history.stageRemoval(target);
            else void history.structure(target.id, () => onDelete!(target));
          }}
        />
      ) : null}
      {blockPicker && blockSource ? (
        <BlockPickerDialog
          blocks={blockOptions}
          blockSource={blockSource}
          mutationError={error}
          mode={blockPicker.mode}
          mixedFeatureLayouts={hasMixedFeatureLayouts(owner.purpose, state.sections)}
          onAdd={(ids, layouts) => actions.add(ids, layouts, blockPicker.beforeId)}
          onClose={() => setBlockPicker(null)}
          previewBaseUrl={previewBaseUrl}
        />
      ) : null}
    </section>
  );
}
