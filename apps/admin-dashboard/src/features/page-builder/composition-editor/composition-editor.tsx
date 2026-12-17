"use client";

import { X } from "lucide-react";
import { useEffect, useImperativeHandle, useMemo, useRef, useState } from "react";

import { ConfirmationDialog } from "../../../components/confirmation-dialog";
import { BackgroundClipboard } from "../../../components/widgets/background/background-clipboard";
import { LocalizedAdminMessage } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { localizeAdminError } from "../../../i18n/admin-errors";
import type { EditorDirtySource } from "../../editor-safety/editor-dirty-state";
import { EditorTargetProvider } from "../../editor-safety/editor-target-registry";
import { localizedBlockName, localizedOwnerName } from "../page-builder-localization";
import { BlockPickerDialog, type BlockPickerTarget } from "./block-picker-dialog";
import { addSelection, hasMixedFeatureLayouts } from "./section-addition";
import { CompositionCollectionContext } from "./composition-collection-context";
import { CompositionMediaContext, useCompositionMedia } from "./composition-media";
import { normalizeSections, reconcileCompositionState } from "./composition-state";
import { PreviewCanvas } from "./preview-canvas";
import {
  acknowledgeSectionDrafts,
  editorValueFor,
  pendingSectionDrafts,
  toggleVisibilityDraft,
  withSectionDraft,
  withoutSectionDraft
} from "./composition-drafts";
import { countCompositionIssuesBySection } from "./composition-issues";
import { SectionInspector } from "./section-inspector";
import { EditorIconButton, SectionList } from "./section-list";
import { CompositionWorkspace } from "./composition-workspace";
import { useCustomCodePreview } from "./use-custom-code-preview";
import { useCompositionDirtyReporting } from "./use-composition-dirty-reporting";
import { useSectionDrag } from "./use-section-drag";
import { useCompositionSelection } from "./use-composition-selection";
import type { CompositionEditorProps, CompositionState, SectionEditorSubject } from "./types";

export function CompositionEditor(props: Readonly<CompositionEditorProps>) {
  const media = useCompositionMedia(props.owner, props.previewMedia);
  return (
    <EditorTargetProvider>
      <CompositionMediaContext.Provider value={media}>
        <BackgroundClipboard key={props.owner.id}>
          <CompositionEditorContent {...props} previewMedia={media.media} />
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
  const customCode = useCustomCodePreview(normalized);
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
  const [noticeVisible, setNoticeVisible] = useState(Boolean(defaultNotice));
  const [deleteTarget, setDeleteTarget] = useState<SectionEditorSubject | null>(null);
  const [blockPicker, setBlockPicker] = useState<BlockPickerTarget | null>(null);
  const additions = { onAdd, onAddBefore, onAddMany };
  const boundaryRef = useRef<HTMLElement>(null);
  const {
    activeTab,
    focusRequest,
    openInspector,
    setActiveTab,
    setSidebarMode,
    setSidebarOpen,
    sidebarMode,
    sidebarOpen
  } = useCompositionSelection({
    initialSidebarMode,
    issueRequest,
    sections: state.sections,
    setState
  });
  useEffect(() => {
    setState((current) => reconcileCompositionState(current, normalized));
  }, [normalized]);

  useCompositionDirtyReporting({
    collectionDirtySource,
    drafts: state.drafts,
    locale,
    onDirtySectionsChange,
    sections: state.sections
  });

  const previewLanguage = useRef<"ar" | "en">("en");
  useImperativeHandle(pageSave?.draftsRef, () => ({
    get language() {
      return previewLanguage.current;
    },
    pending: pendingSectionDrafts(state),
    acknowledge(saved) {
      setState((current) => acknowledgeSectionDrafts(current, saved));
      for (const { section } of saved) {
        if (section.rendererKey === "custom_code") customCode.command(section.id, "reset_to_saved");
      }
    }
  }));

  const drag = useSectionDrag(
    state.sections,
    Boolean(capabilities.reorder && onReorder && !busyId),
    (order) => run("reorder", () => onReorder!(order))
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
      setState((current) => toggleVisibilityDraft(current, section.id));
    } else if (onVisibilityChange) {
      void run(section.id, () => onVisibilityChange(section, section.status !== "ACTIVE"));
    }
  }

  const subtitle = plural("pageBuilder.composition.subtitle", state.sections.length, {
    owner: localizedOwnerName(owner, locale)
  });
  const editorTitle = title ?? t("pageBuilder.composition.title");

  return (
    <section
      aria-labelledby="visual-editor-title"
      className="page-visual-editor"
      data-direction={direction}
      ref={boundaryRef}
    >
      {defaultNotice && noticeVisible ? (
        <div
          aria-label={t("pageBuilder.composition.defaultNoticeLabel")}
          className="notice composition-default-notice"
          role="status"
        >
          <span>{defaultNotice}</span>
          {dismissibleNotice ? (
            <EditorIconButton
              icon={<X aria-hidden size={17} />}
              label={t("pageBuilder.actions.dismissNotice")}
              onClick={() => setNoticeVisible(false)}
            />
          ) : null}
        </div>
      ) : null}
      {error ? (
        <div className="notice">
          <LocalizedAdminMessage message={error} />
        </div>
      ) : null}
      <CompositionWorkspace
        sidebarOpen={sidebarOpen}
        setSidebarOpen={setSidebarOpen}
        preview={(openSidebar) => (
          <PreviewCanvas
            boundaryRef={boundaryRef}
            initialLanguage={locale}
            onOpenSidebar={openSidebar}
            capabilities={capabilities}
            collectionRevision={collectionRevision}
            customCodePreview={customCode.states}
            focusRequest={focusRequest}
            media={previewMedia}
            onLanguageChange={(language) => {
              previewLanguage.current = language;
            }}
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
              if (action === "duplicate" && capabilities.duplicate && onDuplicate) {
                void run(section.id, () => onDuplicate(section));
              }
              if (action === "visibility") toggleVisibility(section);
              if (action === "delete" && capabilities.delete && onDelete) setDeleteTarget(section);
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
              if (onDelete) setDeleteTarget(section);
            }}
            onDuplicate={(section) => {
              if (onDuplicate) void run(section.id, () => onDuplicate(section));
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
                setState((current) => withoutSectionDraft(current, selectedSection.id));
                customCode.command(selectedSection.id, "reset_to_saved");
              }}
              onSave={onSave && !pageSave ? () => void saveSelected() : undefined}
              section={selectedSection}
              showBack={showInspectorBack}
              setActiveTab={setActiveTab}
              value={selectedValue}
            />
          </CompositionCollectionContext.Provider>
        )}
        {pageSave?.footer}
      </CompositionWorkspace>
      {deleteTarget && onDelete ? (
        <ConfirmationDialog
          confirmLabel={t("pageBuilder.actions.deleteSection")}
          description={t("pageBuilder.composition.delete.description")}
          isBusy={busyId === deleteTarget.id}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={() => {
            const target = deleteTarget;
            setDeleteTarget(null);
            void run(target.id, () => onDelete(target));
          }}
          title={t("pageBuilder.composition.delete.title", {
            name: localizedBlockName(deleteTarget, locale)
          })}
        />
      ) : null}
      {blockPicker && blockSource ? (
        <BlockPickerDialog
          blocks={blockOptions}
          blockSource={blockSource}
          mutationError={error}
          mode={blockPicker.mode}
          mixedFeatureLayouts={hasMixedFeatureLayouts(owner.purpose, state.sections)}
          onAdd={(ids, layouts) =>
            run("new", () => addSelection(additions, ids, blockPicker.beforeId, layouts))
          }
          onClose={() => setBlockPicker(null)}
          previewBaseUrl={previewBaseUrl}
        />
      ) : null}
    </section>
  );
}
