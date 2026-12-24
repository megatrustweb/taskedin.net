"use client";

import { useEffect, useState, useImperativeHandle, type Ref } from "react";
import { Blocks } from "lucide-react";
import { EditorPanel } from "../../../components/editor-panel";
import { featureDraft, type FeatureDraft } from "../../../components/admin/feature-pages";
import type { WorkingCopy } from "../editorial-draft";
import { ErrorState, LoadingState } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { FeatureCategory } from "../../../lib/types";
import { FeatureCardFields } from "./feature-card-fields";

export function FeaturePageSettings({
  draftRef,
  copy,
  pageId,
  titles,
  onDirtyChange
}: Readonly<{
  draftRef: Ref<FeatureDraft | undefined>;
  copy: WorkingCopy;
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
  useImperativeHandle(draftRef, () => draft, [draft]);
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
        if (copy.payload?.feature) {
          const feature = copy.payload.feature;
          Object.assign(initial, feature, {
            categoryId: feature.categoryId ?? "",
            nameAr: feature.nameAr ?? undefined,
            nameEn: feature.nameEn ?? undefined,
            imageMediaId: feature.imageMediaId ?? "",
            iconMediaId: feature.iconMediaId ?? ""
          });
        }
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
  }, [api, pageId, copy]);

  useEffect(() => {
    onDirtyChange(dirty);
  }, [dirty, onDirtyChange]);

  if (!draft)
    return loadError ? (
      <ErrorState message={localizeAdminError(loadError, i18n, "content.features.errors.load")} />
    ) : (
      <LoadingState label={t("content.features.loading")} />
    );
  return (
    <EditorPanel
      icon={Blocks}
      title={t("content.features.details.title")}
      description={t("content.features.details.description")}
    >
      <div className="feature-metadata-form">
        <fieldset className="form-section" disabled={!canEdit}>
          <FeatureCardFields
            allowUnassigned
            categories={categories}
            draft={draft}
            onChange={(patch) => setDraft((current) => current && { ...current, ...patch })}
            titles={titles}
          />
        </fieldset>
      </div>
    </EditorPanel>
  );
}
