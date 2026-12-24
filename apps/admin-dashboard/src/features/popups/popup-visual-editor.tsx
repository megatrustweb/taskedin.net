"use client";

import { PanelRightClose, PanelRightOpen } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

import type { CmsDestinationOptions } from "../../components/cta/use-cms-destination-options";
import type { LocalizedFieldLanguage } from "../../components/localized-field";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { EditorIconButton } from "../page-builder/composition-editor/section-list";
import { useResizableSidebar } from "../page-builder/composition-editor/use-resizable-sidebar";
import { PopupEditorForm, type PopupInspectorSection } from "./popup-editor-form";
import type { PopupEditorIssue } from "./popup-editor-errors";
import type { PopupFormState } from "./popup-editor-state";
import { PopupPreviewCanvas, type PopupPreviewResources } from "./popup-preview-frame";
import type { PopupCampaignDetail } from "./types";

const collapsedSidebarWidth = 52;

export function PopupVisualEditor({
  campaign,
  disabled,
  form,
  historyControls,
  previewLanguage,
  onPreviewLanguageChange,
  inspectorOpen,
  inspectorSection,
  issues,
  isDirty,
  isWorking,
  language,
  onChange,
  onInspectorOpenChange,
  onLanguageChange,
  onSectionChange,
  options,
  resources
}: Readonly<{
  campaign: PopupCampaignDetail | null;
  disabled: boolean;
  form: PopupFormState;
  historyControls?: ReactNode;
  previewLanguage: LocalizedFieldLanguage;
  onPreviewLanguageChange: (language: LocalizedFieldLanguage) => void;
  inspectorOpen: boolean;
  inspectorSection: PopupInspectorSection;
  issues?: PopupEditorIssue[];
  isDirty: boolean;
  isWorking: boolean;
  language: LocalizedFieldLanguage;
  onChange: (value: PopupFormState) => void;
  onInspectorOpenChange: (open: boolean) => void;
  onLanguageChange: (language: LocalizedFieldLanguage) => void;
  onSectionChange: (section: PopupInspectorSection) => void;
  options: CmsDestinationOptions;
  resources: PopupPreviewResources;
}>) {
  const { t } = useOptionalAdminI18n();
  const {
    minimumWidth,
    resize,
    resizeWithKeyboard,
    sidebarBounds,
    sidebarWidth,
    startResize,
    stopResize,
    workspaceRef
  } = useResizableSidebar(inspectorOpen);

  return (
    <section aria-label={t("popups.visual.editor")} className="page-visual-editor">
      <div
        className="page-visual-editor__workspace"
        data-sidebar-open={inspectorOpen}
        ref={workspaceRef}
        style={
          {
            "--visual-sidebar-width": `${inspectorOpen ? sidebarWidth : collapsedSidebarWidth}px`
          } as CSSProperties
        }
      >
        <PopupPreviewCanvas
          campaign={campaign}
          form={form}
          historyControls={historyControls}
          language={previewLanguage}
          onLanguageChange={onPreviewLanguageChange}
          resources={resources}
        />
        <aside
          aria-label={t("popups.visual.inspector")}
          className={`visual-editor-sidebar${inspectorOpen ? "" : " is-collapsed"}`}
        >
          <EditorIconButton
            className="visual-sidebar-toggle"
            icon={
              inspectorOpen ? (
                <PanelRightClose aria-hidden size={18} />
              ) : (
                <PanelRightOpen aria-hidden size={18} />
              )
            }
            label={t(inspectorOpen ? "popups.visual.closeSettings" : "popups.visual.openSettings")}
            onClick={() => onInspectorOpenChange(!inspectorOpen)}
          />
          <div aria-hidden={!inspectorOpen} className="visual-editor-sidebar__content">
            <div className="visual-section-inspector">
              <div className="visual-section-inspector__heading" data-has-back="false">
                <div>
                  <strong>
                    {t(
                      form.kind === "OFFER"
                        ? "popups.visual.offerSettings"
                        : "popups.visual.contactSettings"
                    )}
                  </strong>
                  <small>{t("popups.visual.description")}</small>
                </div>
                {isDirty ? <span>{t("popups.editor.unsaved")}</span> : null}
              </div>
              <div className="visual-section-inspector__body">
                <PopupEditorForm
                  access={resources.access}
                  disabled={disabled}
                  issues={issues}
                  isWorking={isWorking}
                  language={language}
                  onChange={onChange}
                  onLanguageChange={onLanguageChange}
                  onSectionChange={onSectionChange}
                  options={options}
                  section={inspectorSection}
                  value={form}
                />
              </div>
            </div>
          </div>
          {inspectorOpen ? (
            <div
              aria-label={t("popups.visual.resize")}
              aria-orientation="vertical"
              aria-valuemax={Math.round(sidebarBounds().maximum)}
              aria-valuemin={minimumWidth}
              aria-valuenow={sidebarWidth}
              className="visual-editor-sidebar__resize-handle"
              onKeyDown={resizeWithKeyboard}
              onPointerCancel={stopResize}
              onPointerDown={startResize}
              onPointerMove={resize}
              onPointerUp={stopResize}
              role="separator"
              tabIndex={0}
              title={t("popups.visual.resizeHint")}
            />
          ) : null}
        </aside>
      </div>
    </section>
  );
}
