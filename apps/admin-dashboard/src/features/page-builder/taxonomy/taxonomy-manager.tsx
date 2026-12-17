"use client";

import { Plus } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  collectionConfigCopy,
  type AdminItem,
  type CollectionConfig
} from "../../../components/admin/collection-manager-config";
import { Button, ErrorState, PageHeading } from "../../../components/ui";
import { localizeAdminError } from "../../../i18n/admin-errors";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import { TaxonomyEditorDialog } from "./taxonomy-editor-dialog";
import { DeletionDialog } from "../deletion/deletion-dialog";
import { TaxonomyTable, taxonomyName } from "./taxonomy-table";
import type { TaxonomyRelation } from "./taxonomy-table-state";

type Feedback = "created" | "updated";

export function TaxonomyManager({
  config,
  relation,
  writePermission
}: Readonly<{
  config: CollectionConfig;
  relation: TaxonomyRelation;
  writePermission: "blog.write" | "features.write";
}>) {
  const { api, staff } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const copy = collectionConfigCopy(config, i18n);
  const write = hasPermission(staff, writePermission);
  const canDelete =
    write &&
    hasPermission(
      staff,
      relation === "features" ? "features.taxonomy.delete" : "blog.taxonomy.delete"
    );
  const isTag = config.endpoint === "blog-tags";
  const addLabel = t(isTag ? "content.taxonomy.addTag" : "content.taxonomy.addCategory");
  const [items, setItems] = useState<AdminItem[]>([]);
  const [editing, setEditing] = useState<AdminItem | null>();
  const [deleting, setDeleting] = useState<AdminItem | null>(null);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [loadError, setLoadError] = useState<unknown>();
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setLoadError(undefined);
      try {
        const next = await api.contentList<AdminItem>(config.endpoint);
        if (!signal?.aborted) setItems(next);
      } catch (error) {
        if (!signal?.aborted) setLoadError(error);
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [api, config.endpoint]
  );

  useEffect(() => {
    const controller = new AbortController();
    void load(controller.signal);
    return () => controller.abort();
  }, [load]);

  async function save(payload: Record<string, unknown>) {
    if (editing) await api.updateContent(config.endpoint, editing.id, payload);
    else await api.createContent(config.endpoint, payload);
    setFeedback(editing ? "updated" : "created");
    setEditing(undefined);
    void load();
  }

  return (
    <div className="pages-manager">
      <PageHeading
        title={copy.title}
        description={copy.description}
        actions={
          write ? (
            <Button onClick={() => setEditing(null)} type="button">
              <Plus aria-hidden size={18} />
              {addLabel}
            </Button>
          ) : undefined
        }
      />
      {feedback ? (
        <div className="notice success" role="status">
          {t(`content.taxonomy.feedback.${feedback}`)}
        </div>
      ) : null}
      {loadError ? (
        <div className="stack">
          <ErrorState message={localizeAdminError(loadError, i18n, "content.errors.load")} />
          <div>
            <Button onClick={() => void load()} type="button" variant="secondary">
              {t("common.actions.retry")}
            </Button>
          </div>
        </div>
      ) : null}
      <TaxonomyTable
        canBrowseUsage={hasPermission(staff, "pages.read")}
        config={config}
        items={items}
        relation={relation}
        isLoading={loading}
        onEdit={write ? setEditing : undefined}
        onDelete={canDelete ? setDeleting : undefined}
      />
      {editing !== undefined && write ? (
        <TaxonomyEditorDialog
          config={config}
          item={editing}
          key={editing?.id ?? "new"}
          onClose={() => setEditing(undefined)}
          onSave={save}
          title={
            editing
              ? t(isTag ? "content.taxonomy.editTag" : "content.taxonomy.editCategory")
              : addLabel
          }
        />
      ) : null}
      {deleting && canDelete ? (
        <DeletionDialog
          key={deleting.id}
          id={deleting.id}
          name={taxonomyName(deleting, i18n.locale)}
          kind={isTag ? "blogTag" : relation === "features" ? "featureCategory" : "blogCategory"}
          options={items
            .filter((item) => item.id !== deleting.id)
            .map((item) => ({
              value: item.id,
              label: taxonomyName(item, i18n.locale),
              detail: taxonomyName(item, i18n.locale === "ar" ? "en" : "ar")
            }))}
          onStale={() => void load()}
          onClose={() => setDeleting(null)}
          onDeleted={(id) => {
            setItems((current) => current.filter((item) => item.id !== id));
            setFeedback(null);
            void load();
            setDeleting(null);
          }}
        />
      ) : null}
    </div>
  );
}
