"use client";

import { SortableItemCards } from "./sortable-item-cards";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { localizedWidgetOption } from "../../features/page-builder/section-editors/widget-localization";
import { managedTextInputHintForField } from "../../features/page-builder/section-editors/registry-core";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import { useAuth } from "../../lib/auth-context";
import { CtaEditor } from "../cta/cta-editor";
import { useCmsDestinationOptions } from "../cta/use-cms-destination-options";
import { LocalizedField } from "../localized-field";
import { Field, SelectInput } from "../ui";
import { SolutionTabSlidesEditor } from "./solution-tab-slides-editor";
import {
  createEmptySolutionTab,
  moveSolutionItem,
  readSolutionTabs,
  solutionTabTones,
  writeSolutionTabs,
  type SolutionTabEditorItem,
  type SolutionTabTone
} from "./solution-tabs-editor-state";

function newTabId() {
  const suffix = globalThis.crypto?.randomUUID?.() ?? Date.now();
  return `solution-tab-${suffix}`;
}

function tagsFromText(value: string) {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean)
    .slice(0, 8);
}

export function SolutionTabsEditor({
  onChange,
  value
}: Readonly<{
  onChange: (value: WidgetEditorValue) => void;
  value: WidgetEditorValue;
}>) {
  const translator = useOptionalAdminI18n();
  const { t } = translator;
  const { api } = useAuth();
  const destinationOptions = useCmsDestinationOptions(api);
  const tabs = readSolutionTabs(value);
  const commit = (next: readonly SolutionTabEditorItem[]) =>
    onChange(writeSolutionTabs(value, next));
  const update = (
    index: number,
    updateTab: (tab: SolutionTabEditorItem) => SolutionTabEditorItem
  ) => {
    const next = [...tabs];
    const current = next[index];
    if (!current) return;
    next[index] = updateTab(current);
    commit(next);
  };

  return (
    <SortableItemCards
      items={tabs}
      maximum={8}
      labels={{
        title: t("widgets.solutions.title"),
        description: t("widgets.solutions.description"),
        item: t("widgets.solutions.item"),
        empty: t("widgets.solutions.empty"),
        untitled: t("widgets.solutions.untitled"),
        add: t("widgets.actions.addTab")
      }}
      titleFor={(tab) => tab.tabLabel[translator.locale] || tab.tabLabel.en || tab.tabLabel.ar}
      commit={commit}
      move={moveSolutionItem}
      create={() => createEmptySolutionTab(newTabId())}
    >
      {(tab, index) => (
        <>
          <div className="grid cols-2 showcase-card-editor__fields">
            <LocalizedField
              label={t("widgets.solutions.label")}
              onChange={(language, next) =>
                update(index, (current) => ({
                  ...current,
                  tabLabel: { ...current.tabLabel, [language]: next }
                }))
              }
              value={tab.tabLabel}
            />
            <Field label={t("widgets.solutions.colorTone")}>
              <SelectInput
                onChange={(event) =>
                  update(index, (current) => ({
                    ...current,
                    tone: event.target.value as SolutionTabTone
                  }))
                }
                value={tab.tone}
              >
                {solutionTabTones.map((tone) => (
                  <option key={tone} value={tone}>
                    {localizedWidgetOption(tone, translator)}
                  </option>
                ))}
              </SelectInput>
            </Field>
            <LocalizedField
              label={t("widgets.solutions.eyebrow")}
              onChange={(language, next) =>
                update(index, (current) => ({
                  ...current,
                  eyebrow: { ...current.eyebrow, [language]: next }
                }))
              }
              value={tab.eyebrow}
            />
            <LocalizedField
              hint={managedTextInputHintForField("title", "text", translator)}
              kind="textarea"
              label={t("widgets.solutions.titleField")}
              onChange={(language, next) =>
                update(index, (current) => ({
                  ...current,
                  title: { ...current.title, [language]: next }
                }))
              }
              value={tab.title}
            />
            <LocalizedField
              hint={managedTextInputHintForField("description", "formattedText", translator)}
              kind="formattedText"
              label={t("widgets.solutions.descriptionField")}
              onChange={(language, next) =>
                update(index, (current) => ({
                  ...current,
                  description: { ...current.description, [language]: next }
                }))
              }
              value={tab.description}
            />
            <LocalizedField
              label={t("widgets.solutions.tags")}
              onChange={(language, next) =>
                update(index, (current) => ({
                  ...current,
                  tags: { ...current.tags, [language]: tagsFromText(next) }
                }))
              }
              value={{ ar: tab.tags.ar.join(", "), en: tab.tags.en.join(", ") }}
            />
            <CtaEditor
              error={destinationOptions.error}
              id={`solution-tab-${tab.id}`}
              isLoading={destinationOptions.isLoading}
              label={t("widgets.solutions.action")}
              onChange={(next) =>
                update(index, (current) => ({
                  ...current,
                  ctaLabel: { ar: next.labelAr, en: next.labelEn },
                  ctaPageId: next.pageId,
                  externalLinkKey: next.externalLinkKey,
                  link: next.link
                }))
              }
              options={destinationOptions.data ?? { externalLinks: [], pages: [] }}
              value={{
                externalLinkKey: tab.externalLinkKey,
                labelAr: tab.ctaLabel.ar,
                labelEn: tab.ctaLabel.en,
                link: tab.link,
                pageId: tab.ctaPageId
              }}
            />
            <Field label={t("widgets.showcase.destination")}>
              <SelectInput
                onChange={(event) =>
                  update(index, (current) => ({
                    ...current,
                    openInNewTab: event.target.value === "new"
                  }))
                }
                value={tab.openInNewTab ? "new" : "same"}
              >
                <option value="same">{t("widgets.showcase.destination.same")}</option>
                <option value="new">{t("widgets.showcase.destination.new")}</option>
              </SelectInput>
            </Field>
          </div>
          <SolutionTabSlidesEditor
            onChange={(slides) => update(index, (current) => ({ ...current, slides }))}
            tab={tab}
          />
        </>
      )}
    </SortableItemCards>
  );
}
