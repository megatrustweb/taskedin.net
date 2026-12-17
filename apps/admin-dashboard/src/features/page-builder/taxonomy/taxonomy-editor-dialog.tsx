"use client";

import { useState } from "react";
import { AdminDialog } from "../../../components/admin-dialog";
import { InitialFieldLanguage } from "../../../components/localized-field";
import {
  collectionFormValidationKey,
  collectionPayload,
  initialCollectionForm,
  type AdminItem,
  type CollectionConfig
} from "../../../components/admin/collection-manager-config";
import { CollectionManagerForm } from "../../../components/admin/collection-manager-form";
import { ErrorState } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import { UnsavedChangesDialog } from "../../editor-safety/unsaved-changes-dialog";
import { FeatureCategoryArtwork, categoryArtworkFields } from "./feature-category-artwork";
import styles from "./taxonomy-editor.module.css";

export function TaxonomyEditorDialog({
  config,
  item,
  title,
  onClose,
  onSave
}: Readonly<{
  config: CollectionConfig;
  item: AdminItem | null;
  title: string;
  onClose: () => void;
  onSave: (payload: Record<string, unknown>) => Promise<void>;
}>) {
  const i18n = useAdminI18n();
  const isFeature = config.endpoint === "feature-categories";
  const fields = isFeature ? [...config.formFields, ...categoryArtworkFields] : config.formFields;
  const [baseline] = useState(() => initialCollectionForm(fields, item));
  const [form, setForm] = useState(baseline);
  const [saving, setSaving] = useState(false);
  const [discard, setDiscard] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dirty = !sameEditorBaseline(form, baseline);

  function close() {
    if (saving) return;
    if (dirty) setDiscard(true);
    else onClose();
  }

  async function save() {
    if (saving) return;
    const validation = collectionFormValidationKey(fields, form);
    if (validation) {
      setError(i18n.t(validation));
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const payload = collectionPayload(fields, form);
      if (isFeature && item) payload.updatedAt = item.updatedAt;
      await onSave(payload);
    } catch (error) {
      setError(localizeAdminError(error, i18n, "content.errors.save"));
      setSaving(false);
    }
  }

  return (
    <>
      <AdminDialog
        isBusy={saving}
        isDirty={dirty}
        onClose={onClose}
        onDiscardRequest={() => setDiscard(true)}
        open
        title={title}
      >
        {error ? <ErrorState message={error} /> : null}
        <div className={styles.form}>
          <InitialFieldLanguage.Provider value={i18n.locale}>
            <CollectionManagerForm
              config={config}
              descriptionRows={3}
              editing={Boolean(item)}
              form={form}
              onCancel={close}
              onChange={(key, value) => setForm((current) => ({ ...current, [key]: value }))}
              onSave={() => void save()}
              saving={saving}
              showHeading={false}
            >
              {isFeature ? (
                <FeatureCategoryArtwork
                  form={form}
                  onChange={(patch) => setForm((current) => ({ ...current, ...patch }))}
                />
              ) : null}
            </CollectionManagerForm>
          </InitialFieldLanguage.Provider>
        </div>
      </AdminDialog>
      {discard ? (
        <UnsavedChangesDialog
          dirtySources={[{ dirty: true, id: config.endpoint, label: title }]}
          onDiscard={onClose}
          onKeepEditing={() => setDiscard(false)}
        />
      ) : null}
    </>
  );
}
