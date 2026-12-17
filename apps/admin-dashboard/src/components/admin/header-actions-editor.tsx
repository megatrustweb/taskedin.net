"use client";

import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { defaultPublicHeaderConfig } from "@taskedin/shared-types-validation";

import { addHeaderAction, type PublicHeaderAction } from "../../lib/branding-header-config";
import { CtaEditor, type CtaEditorValue } from "../cta/cta-editor";
import type { CmsDestinationOptions } from "../cta/use-cms-destination-options";
import { Button, Field, SelectInput } from "../ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";

function actionFromEditorValue(
  action: PublicHeaderAction,
  value: CtaEditorValue
): PublicHeaderAction {
  return {
    id: action.id,
    label: { ar: value.labelAr, en: value.labelEn },
    ...(value.pageId ? { pageId: value.pageId } : {}),
    ...(value.link ? { link: value.link } : {}),
    ...(value.externalLinkKey ? { externalLinkKey: value.externalLinkKey } : {}),
    emphasis: action.emphasis,
    visibility: { ...action.visibility }
  };
}

function moveAction(
  actions: readonly PublicHeaderAction[],
  currentIndex: number,
  nextIndex: number
): PublicHeaderAction[] {
  if (nextIndex < 0 || nextIndex >= actions.length) return [...actions];
  const next = [...actions];
  [next[currentIndex], next[nextIndex]] = [next[nextIndex]!, next[currentIndex]!];
  return next;
}

export function HeaderActionsEditor({
  actions,
  error,
  isLoading,
  onChange,
  options
}: Readonly<{
  actions: readonly PublicHeaderAction[];
  error?: string | null;
  isLoading?: boolean;
  onChange: (actions: PublicHeaderAction[]) => void;
  options: CmsDestinationOptions;
}>) {
  const i18n = useAdminI18n();
  const { t } = i18n;
  const updateAction = (
    actionId: string,
    update: (action: PublicHeaderAction) => PublicHeaderAction
  ) => onChange(actions.map((action) => (action.id === actionId ? update(action) : action)));

  return (
    <section aria-label={t("settings.header.title")} className="stack">
      <div className="row between">
        <div>
          <h2>{t("settings.header.heading")}</h2>
          <p className="muted">{t("settings.header.description")}</p>
        </div>
        <Button
          aria-label={t("settings.header.addLabel")}
          disabled={actions.length >= 6}
          onClick={() => {
            const added = addHeaderAction(defaultPublicHeaderConfig).actions[0];
            if (added) onChange([...actions, added]);
          }}
          type="button"
          variant="secondary"
        >
          <Plus aria-hidden size={16} />
          {t("settings.header.add")}
        </Button>
      </div>

      {actions.length === 0 ? <p className="muted">{t("settings.header.empty")}</p> : null}

      {actions.map((action, index) => (
        <article className="card stack" key={action.id}>
          <div className="row between">
            <strong>{t("settings.header.action", { number: i18n.number(index + 1) })}</strong>
            <div className="row">
              <Button
                aria-label={t("settings.header.moveUp", { id: action.id })}
                disabled={index === 0}
                onClick={() => onChange(moveAction(actions, index, index - 1))}
                type="button"
                variant="secondary"
              >
                <ArrowUp aria-hidden size={16} />
              </Button>
              <Button
                aria-label={t("settings.header.moveDown", { id: action.id })}
                disabled={index === actions.length - 1}
                onClick={() => onChange(moveAction(actions, index, index + 1))}
                type="button"
                variant="secondary"
              >
                <ArrowDown aria-hidden size={16} />
              </Button>
              <Button
                aria-label={t("settings.header.delete", { id: action.id })}
                onClick={() => onChange(actions.filter((candidate) => candidate.id !== action.id))}
                type="button"
                variant="danger"
              >
                <Trash2 aria-hidden size={16} />
              </Button>
            </div>
          </div>

          <CtaEditor
            error={error}
            id={action.id}
            isLoading={isLoading}
            label={t("settings.header.action", { number: i18n.number(index + 1) })}
            onChange={(value) =>
              updateAction(action.id, (current) => actionFromEditorValue(current, value))
            }
            options={options}
            value={{
              externalLinkKey: action.externalLinkKey ?? "",
              labelAr: action.label.ar,
              labelEn: action.label.en,
              link: action.link ?? "",
              pageId: action.pageId ?? ""
            }}
          />

          <div className="grid cols-2">
            <Field label={t("settings.header.emphasis")}>
              <SelectInput
                aria-label={t("settings.header.emphasisLabel", { id: action.id })}
                onChange={(event) =>
                  updateAction(action.id, (current) => ({
                    ...current,
                    emphasis: event.target.value as PublicHeaderAction["emphasis"]
                  }))
                }
                value={action.emphasis}
              >
                <option value="primary">{t("settings.header.emphasis.primary")}</option>
                <option value="secondary">{t("settings.header.emphasis.secondary")}</option>
                <option value="text">{t("settings.header.emphasis.text")}</option>
              </SelectInput>
            </Field>
            <fieldset className="field">
              <legend>{t("settings.header.visibility")}</legend>
              <label className="row">
                <input
                  aria-label={t("settings.header.visibleAr", { id: action.id })}
                  checked={action.visibility.ar}
                  onChange={(event) =>
                    updateAction(action.id, (current) => ({
                      ...current,
                      visibility: { ...current.visibility, ar: event.target.checked }
                    }))
                  }
                  type="checkbox"
                />
                {t("settings.header.arabic")}
              </label>
              <label className="row">
                <input
                  aria-label={t("settings.header.visibleEn", { id: action.id })}
                  checked={action.visibility.en}
                  onChange={(event) =>
                    updateAction(action.id, (current) => ({
                      ...current,
                      visibility: { ...current.visibility, en: event.target.checked }
                    }))
                  }
                  type="checkbox"
                />
                {t("settings.header.english")}
              </label>
            </fieldset>
          </div>
        </article>
      ))}
    </section>
  );
}
