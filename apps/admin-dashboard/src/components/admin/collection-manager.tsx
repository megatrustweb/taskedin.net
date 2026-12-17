"use client";

import { useCallback, useEffect, useState } from "react";

import {
  sameEditorBaseline,
  type EditorDirtySource
} from "../../features/editor-safety/editor-dirty-state";
import { UnsavedChangesDialog } from "../../features/editor-safety/unsaved-changes-dialog";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import { AdminDialog } from "../admin-dialog";
import {
  Button,
  EmptyState,
  ErrorState,
  LoadingState,
  LocalizedAdminMessage,
  PageHeading
} from "../ui";
import {
  collectionConfigCopy,
  collectionFieldLabel,
  collectionFormValidationKey,
  collectionPayload,
  initialCollectionForm,
  type AdminItem,
  type CollectionConfig
} from "./collection-manager-config";
import { CollectionManagerForm } from "./collection-manager-form";
import { CollectionManagerTable, CollectionTableValue } from "./collection-manager-table";

export {
  collectionConfigCopy,
  collectionFieldDirection,
  collectionFieldLabel,
  collectionFormValidationKey,
  groupCollectionFormFields,
  localizedCollectionValue
} from "./collection-manager-config";
export type {
  AdminField,
  AdminFieldKind,
  AdminRelationField,
  CollectionConfig,
  CollectionReadinessRule
} from "./collection-manager-config";

interface CollectionDialogOptions {
  canWrite: boolean;
  onClose: () => void;
  onDirtyChange?: (source: EditorDirtySource | null) => void;
  onSaved?: () => void;
}

export function CollectionManager({
  config,
  dialog
}: Readonly<{ config: CollectionConfig; dialog?: CollectionDialogOptions }>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [items, setItems] = useState<AdminItem[]>([]);
  const [editing, setEditing] = useState<AdminItem | null>(null);
  const [form, setForm] = useState(() => initialCollectionForm(config.formFields));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<"created" | "updated" | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [showForm, setShowForm] = useState(!dialog);
  const [discardAction, setDiscardAction] = useState<"close" | "list" | null>(null);
  const copy = collectionConfigCopy(config, i18n);
  const canWrite = !dialog || dialog.canWrite;
  const dirty =
    showForm && !sameEditorBaseline(form, initialCollectionForm(config.formFields, editing));
  const onDirtyChange = dialog?.onDirtyChange;

  useEffect(() => {
    onDirtyChange?.(
      dirty ? { dirty, id: `collection:${config.endpoint}`, label: copy.title } : null
    );
  }, [config.endpoint, copy.title, dirty, onDirtyChange]);

  useEffect(() => () => onDirtyChange?.(null), [onDirtyChange]);

  const load = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);
    try {
      setItems(await api.contentList<AdminItem>(config.endpoint));
    } catch (error) {
      setLoadError(localizeAdminError(error, i18n, "content.errors.load"));
    } finally {
      setIsLoading(false);
    }
  }, [api, config.endpoint, i18n]);

  useEffect(() => {
    void load();
  }, [load]);

  function openForm(item: AdminItem | null) {
    setEditing(item);
    setForm(initialCollectionForm(config.formFields, item));
    setFeedback(null);
    setSaveError(null);
    setShowForm(true);
  }

  function leaveForm() {
    openForm(null);
    setShowForm(!dialog);
  }

  function cancelForm() {
    if (dialog && dirty) setDiscardAction("list");
    else leaveForm();
  }

  async function save() {
    if (!canWrite || isSaving) return;
    const validationKey = collectionFormValidationKey(config.formFields, form);
    if (validationKey) {
      setSaveError(t(validationKey));
      return;
    }

    setSaveError(null);
    setFeedback(null);
    setIsSaving(true);
    try {
      const payload = collectionPayload(config.formFields, form);
      if (editing) await api.updateContent(config.endpoint, editing.id, payload);
      else await api.createContent(config.endpoint, payload);
      leaveForm();
      setFeedback(editing ? "updated" : "created");
      dialog?.onSaved?.();
      await load();
    } catch (error) {
      setSaveError(localizeAdminError(error, i18n, "content.errors.save"));
    } finally {
      setIsSaving(false);
    }
  }

  const formPanel =
    showForm && canWrite ? (
      <CollectionManagerForm
        config={config}
        editing={Boolean(editing)}
        focusOnMount={Boolean(dialog)}
        form={form}
        onCancel={dialog || editing ? cancelForm : undefined}
        onChange={(key, value) => setForm((current) => ({ ...current, [key]: value }))}
        onSave={() => void save()}
        saving={isSaving}
      />
    ) : null;
  const statusPanel = (
    <>
      {copy.permissionNote ? <div className="notice">{copy.permissionNote}</div> : null}
      {saveError ? <ErrorState message={saveError} /> : null}
      {feedback ? (
        <div className="notice success" role="status">
          <LocalizedAdminMessage message={t(`content.collection.feedback.${feedback}`)} />
        </div>
      ) : null}
    </>
  );
  const loadStatus = isLoading ? (
    <LoadingState label={t("content.collection.loading", { collection: copy.title })} />
  ) : loadError ? (
    <div className="stack">
      <ErrorState message={loadError} />
      <Button onClick={() => void load()} type="button" variant="secondary">
        {t("common.actions.retry")}
      </Button>
    </div>
  ) : null;

  if (dialog) {
    if (discardAction) {
      return (
        <UnsavedChangesDialog
          dirtySources={[{ dirty: true, id: config.endpoint, label: copy.title }]}
          onDiscard={() => {
            setDiscardAction(null);
            if (discardAction === "close") dialog.onClose();
            else leaveForm();
          }}
          onKeepEditing={() => setDiscardAction(null)}
        />
      );
    }

    return (
      <AdminDialog
        description={copy.description}
        isBusy={isSaving}
        isDirty={dirty}
        onClose={dialog.onClose}
        onDiscardRequest={() => setDiscardAction("close")}
        open
        size="wide"
        title={copy.title}
      >
        <div className="stack">
          {statusPanel}
          {showForm
            ? formPanel
            : (loadStatus ?? (
                <CollectionManagerTable
                  config={config}
                  items={items}
                  onCreate={canWrite ? () => openForm(null) : undefined}
                  onEdit={canWrite ? (item) => openForm(item) : undefined}
                />
              ))}
        </div>
      </AdminDialog>
    );
  }

  if (isLoading) return loadStatus;

  return (
    <>
      <PageHeading title={copy.title} description={copy.description} />
      {statusPanel}
      {loadStatus ?? (
        <section className="panel">
          <div className="table-wrap">
            {items.length ? (
              <table>
                <thead>
                  <tr>
                    {config.listFields.map((field) => (
                      <th key={field.key} scope="col">
                        {collectionFieldLabel(field, i18n)}
                      </th>
                    ))}
                    <th scope="col">{t("content.collection.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id}>
                      {config.listFields.map((field) => (
                        <td key={field.key}>
                          <CollectionTableValue field={field} item={item} />
                        </td>
                      ))}
                      <td>
                        <Button
                          disabled={isSaving}
                          onClick={() => openForm(item)}
                          type="button"
                          variant="secondary"
                        >
                          {t("common.actions.edit")}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <EmptyState title={copy.emptyTitle} />
            )}
          </div>
        </section>
      )}
      {formPanel}
    </>
  );
}
