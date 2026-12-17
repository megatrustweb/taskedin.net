"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  featureCardPayload,
  featureDraft,
  featureValidationKey
} from "../../../components/admin/feature-pages";
import { Button, ErrorState, LoadingState } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { FeatureCategory } from "../../../lib/types";
import { FeatureCardFields } from "./feature-card-fields";

export function FeaturePageSettings({
  pageId,
  titles,
  onDirtyChange
}: Readonly<{
  pageId: string;
  titles: { titleAr: string; titleEn: string };
  onDirtyChange: (dirty: boolean) => void;
}>) {
  const { api, staff } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [categories, setCategories] = useState<FeatureCategory[]>([]);
  const [saved, setSaved] = useState<ReturnType<typeof featureDraft>>();
  const [draft, setDraft] = useState<ReturnType<typeof featureDraft>>();
  const [loadError, setLoadError] = useState<unknown>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [savedMessage, setSavedMessage] = useState<string>();
  const canEdit = hasPermission(staff, "features.write") && hasPermission(staff, "pages.write");
  const dirty = Boolean(draft) && JSON.stringify(saved) !== JSON.stringify(draft);

  useEffect(() => {
    let active = true;
    void Promise.all([api.features(), api.featureCategories()])
      .then(([features, nextCategories]) => {
        if (!active) return;
        const initial = featureDraft(
          features.find((feature) => feature.pageId === pageId),
          nextCategories
        );
        setCategories(nextCategories);
        setSaved(initial);
        setDraft(initial);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error);
      });
    return () => {
      active = false;
    };
  }, [api, pageId]);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || !canEdit) return;
    const issue = featureValidationKey(draft, titles, true);
    if (issue) {
      setError(t(issue));
      return;
    }
    setBusy(true);
    setError(undefined);
    setSavedMessage(undefined);
    try {
      const next = featureDraft(
        await api.upsertFeature(pageId, {
          ...featureCardPayload(draft),
          categoryId: draft.categoryId || null
        }),
        categories
      );
      setSaved(next);
      setDraft(next);
      setSavedMessage(t("content.features.feedback.saved"));
    } catch (error: unknown) {
      setError(localizeAdminError(error, i18n, "content.features.errors.save"));
    } finally {
      setBusy(false);
    }
  }

  if (!draft)
    return loadError ? (
      <ErrorState message={localizeAdminError(loadError, i18n, "content.features.errors.load")} />
    ) : (
      <LoadingState label={t("content.features.loading")} />
    );
  return (
    <form className="panel feature-metadata-form" onSubmit={(event) => void save(event)}>
      <h2>{t("content.features.details.title")}</h2>
      <p className="muted">{t("content.features.details.description")}</p>
      {error && <ErrorState message={error} />}
      <fieldset className="form-section" disabled={!canEdit || busy}>
        <FeatureCardFields
          allowUnassigned
          categories={categories}
          draft={draft}
          onChange={(patch) => setDraft((current) => current && { ...current, ...patch })}
          titles={titles}
        />
      </fieldset>
      {savedMessage && (
        <div className="notice success" role="status">
          {savedMessage}
        </div>
      )}
      {canEdit && (
        <div className="actions">
          <Button type="submit" disabled={busy}>
            {t(busy ? "content.features.saving" : "content.features.save")}
          </Button>
        </div>
      )}
    </form>
  );
}
