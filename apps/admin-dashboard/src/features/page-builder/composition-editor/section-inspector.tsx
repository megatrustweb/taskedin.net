"use client";

import { ArrowLeft, ArrowRight, FileText, Palette, Save, SlidersHorizontal } from "lucide-react";
import { useLayoutEffect, useRef, type ReactNode } from "react";

import { Button } from "../../../components/ui";
import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { AdminMessageKey } from "../../../i18n/messages/catalog";
import type { AdminEditorIssue } from "../../editor-safety/editor-issues";
import { localizedBlockName } from "../page-builder-localization";
import { SectionEditorRegistry, getSectionEditorTabs } from "../section-editors/registry";
import { EditorIconButton } from "./section-list";
import { resolveCompositionIssueTarget } from "./composition-issues";
import type { SectionEditorSubject, SectionEditorTab, SectionEditorValue } from "./types";
import type { CustomCodePreviewCommand, CustomCodePreviewState } from "./custom-code-preview-state";

const tabMeta: Record<SectionEditorTab, { labelKey: AdminMessageKey; icon: ReactNode }> = {
  content: {
    labelKey: "pageBuilder.inspector.tab.content",
    icon: <FileText aria-hidden size={16} />
  },
  style: { labelKey: "pageBuilder.inspector.tab.style", icon: <Palette aria-hidden size={16} /> },
  advanced: {
    labelKey: "pageBuilder.inspector.tab.advanced",
    icon: <SlidersHorizontal aria-hidden size={16} />
  }
};

export function SectionInspector({
  activeTab,
  busy,
  dirty,
  issues = [],
  customCodeDiagnostics,
  customCodePreview,
  onBack,
  onChange,
  onCustomCodePreviewCommand,
  onResetToSaved,
  onSave,
  section,
  setActiveTab,
  value,
  showBack = true
}: Readonly<{
  activeTab: SectionEditorTab;
  busy: boolean;
  dirty: boolean;
  issues?: readonly AdminEditorIssue[];
  customCodeDiagnostics?: string[];
  customCodePreview?: CustomCodePreviewState;
  onBack: () => void;
  onChange: (value: SectionEditorValue) => void;
  onCustomCodePreviewCommand?: (
    command: Exclude<CustomCodePreviewCommand, "reset_to_saved">
  ) => void;
  onResetToSaved?: () => void;
  onSave?: () => void;
  section: SectionEditorSubject | null;
  setActiveTab: (tab: SectionEditorTab) => void;
  value: SectionEditorValue | null;
  showBack?: boolean;
}>) {
  const { direction, locale, number, t } = useOptionalAdminI18n();
  const panel = useRef<HTMLDivElement>(null);
  const positions = useRef(new Map<string, number>());
  const scrollKey = section?.id + "-" + activeTab;
  useLayoutEffect(() => {
    const node = panel.current;
    if (!node) return;
    node.scrollTop = positions.current.get(scrollKey) ?? 0;
  }, [scrollKey]);
  if (!section || !value) {
    return (
      <div className="visual-section-inspector visual-section-inspector--empty">
        {t("pageBuilder.composition.inspector.empty")}
      </div>
    );
  }
  const availableTabs = getSectionEditorTabs(section);
  const selectedTab = availableTabs.includes(activeTab)
    ? activeTab
    : (availableTabs[0] ?? "advanced");
  const issueCounts = new Map<SectionEditorTab, number>();
  for (const issue of issues) {
    const tab = resolveCompositionIssueTarget(issue, section).tab;
    issueCounts.set(tab, (issueCounts.get(tab) ?? 0) + 1);
  }

  return (
    <div className="visual-section-inspector">
      <div className="visual-section-inspector__heading" data-has-back={showBack}>
        {showBack ? (
          <EditorIconButton
            icon={
              direction === "rtl" ? (
                <ArrowRight aria-hidden size={17} />
              ) : (
                <ArrowLeft aria-hidden size={17} />
              )
            }
            label={t("pageBuilder.actions.backToSections")}
            onClick={onBack}
          />
        ) : null}
        <div>
          <strong>{localizedBlockName(section, locale)}</strong>
          <small>{section.blockKey}</small>
        </div>
        {dirty ? <span>{t("pageBuilder.composition.unsaved")}</span> : null}
      </div>
      <div
        aria-label={t("pageBuilder.inspector.settings")}
        className="visual-section-tabs"
        role="tablist"
        style={{ gridTemplateColumns: `repeat(${availableTabs.length}, minmax(0, 1fr))` }}
      >
        {availableTabs.map((tab) => {
          const issueCount = issueCounts.get(tab) ?? 0;
          return (
            <button
              aria-label={
                issueCount
                  ? `${t(tabMeta[tab].labelKey)} · ${t("common.editorSafety.issueCount", { count: number(issueCount) })}`
                  : undefined
              }
              aria-selected={selectedTab === tab}
              className={selectedTab === tab ? "is-active" : ""}
              key={tab}
              onClick={() => setActiveTab(tab)}
              role="tab"
              type="button"
            >
              {tabMeta[tab].icon}
              <span>{t(tabMeta[tab].labelKey)}</span>
              {issueCount ? (
                <span className="visual-section-tab__issue-count">{number(issueCount)}</span>
              ) : null}
            </button>
          );
        })}
      </div>
      <div
        className="visual-section-inspector__body"
        ref={panel}
        onScroll={(e) => positions.current.set(scrollKey, e.currentTarget.scrollTop)}
        id="section-inspector-panel"
        role="tabpanel"
        tabIndex={-1}
      >
        <SectionEditorRegistry
          activeTab={selectedTab}
          customCodeDiagnostics={customCodeDiagnostics}
          customCodePreview={customCodePreview}
          issues={issues}
          onChange={onChange}
          onCustomCodePreviewCommand={onCustomCodePreviewCommand}
          onResetToSaved={onResetToSaved}
          subject={section}
          value={value}
        />
      </div>
      {onSave ? (
        <div className="visual-section-inspector__footer">
          <Button disabled={busy || !dirty} onClick={onSave} type="button">
            <Save aria-hidden size={16} /> {t("pageBuilder.actions.saveSection")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
