"use client";
import { isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";

import { X } from "lucide-react";
import { BlockIconPicker } from "./block-icon-picker";
import { SortableItemCards } from "./sortable-item-cards";

import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { LocalizedField } from "../localized-field";
import { CompositionImagePicker } from "../../features/page-builder/composition-editor/composition-image-picker";
import { Button } from "../ui";
import {
  createEmptyIntegrationItem,
  moveIntegrationItem,
  readIntegrationItems,
  writeIntegrationItems,
  type IntegrationEditorItem
} from "./integration-items-editor-state";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";

const MAX_INTEGRATIONS = 12;

function newIntegrationId() {
  return globalThis.crypto?.randomUUID
    ? `integration-${globalThis.crypto.randomUUID()}`
    : `integration-${Date.now()}`;
}

export function IntegrationItemsEditor({
  onChange,
  value
}: Readonly<{
  onChange: (value: WidgetEditorValue) => void;
  value: WidgetEditorValue;
}>) {
  const { t } = useOptionalAdminI18n();
  const items = readIntegrationItems(value);
  const commit = (next: readonly IntegrationEditorItem[]) =>
    onChange(writeIntegrationItems(value, next));
  const update = (
    index: number,
    updateItem: (item: IntegrationEditorItem) => IntegrationEditorItem
  ) => {
    const next = [...items];
    const current = next[index];
    if (!current) return;
    next[index] = updateItem(current);
    commit(next);
  };

  return (
    <SortableItemCards
      kind="integrations"
      items={items}
      maximum={MAX_INTEGRATIONS}
      commit={commit}
      create={() => createEmptyIntegrationItem(newIntegrationId())}
      move={moveIntegrationItem}
    >
      {(item, index) => (
        <div className="grid cols-2 showcase-card-editor__fields">
          <LocalizedField
            label={t("widgets.integrations.name")}
            onChange={(language, next) =>
              update(index, (current) => ({
                ...current,
                title: { ...current.title, [language]: next }
              }))
            }
            value={item.title}
          />
          <div className="showcase-card-editor__media-field">
            <CompositionImagePicker
              label={t("widgets.integrations.logo")}
              onChange={(mediaId) => update(index, (current) => ({ ...current, mediaId }))}
              value={item.mediaId}
            />
            {item.mediaId ? (
              <Button
                onClick={() => update(index, (current) => ({ ...current, mediaId: "" }))}
                type="button"
                variant="secondary"
              >
                <X aria-hidden size={14} /> {t("common.actions.clear")}
              </Button>
            ) : null}
          </div>
          <BlockIconPicker
            label={t("widgets.integrations.fallbackIcon")}
            value={item.iconKey}
            onChange={(iconKey) => {
              if (isBlockIconKey(iconKey)) update(index, (current) => ({ ...current, iconKey }));
            }}
            onReset={() => update(index, (current) => ({ ...current, iconKey: "plug" }))}
          />
        </div>
      )}
    </SortableItemCards>
  );
}
