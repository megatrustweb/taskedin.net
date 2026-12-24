"use client";

import { useState } from "react";
import { AdminDialog } from "../../components/admin-dialog";
import { Button, ErrorState } from "../../components/ui";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../../lib/auth-context";
import type { PricingModule } from "../../lib/types";
import { sameEditorBaseline } from "../editor-safety/editor-dirty-state";
import { UnsavedChangesDialog } from "../editor-safety/unsaved-changes-dialog";
import { useEditorNavigationGuard } from "../editor-safety/use-editor-navigation-guard";
import { PricingModuleEditor } from "./pricing-module-editor";
import { moduleForm, modulePayload, moduleValidationKey } from "./pricing-module-form";
import { catalog } from "./use-pricing-data";

export function PricingModuleDialog({
  item,
  nextOrder,
  canReadMedia,
  onClose,
  onSaved
}: Readonly<{
  item?: PricingModule;
  nextOrder: number;
  canReadMedia: boolean;
  onClose: () => void;
  onSaved: () => void;
}>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [baseline] = useState(() => moduleForm(item, nextOrder));
  const [form, setForm] = useState(baseline);
  const [busy, setBusy] = useState(false);
  const [issue, setIssue] = useState<AdminMessageKey | null>(null);
  const [failure, setFailure] = useState<unknown>();
  const title = t(item ? "pricing.modules.editor.edit" : "pricing.modules.editor.create");
  const dirty = !sameEditorBaseline(form, baseline);
  const navigation = useEditorNavigationGuard([{ id: "pricing-module", label: title, dirty }]);
  const dismiss = () => navigation.requestNavigation(onClose);

  async function save() {
    if (busy) return;
    const error = moduleValidationKey(form);
    setIssue(error);
    setFailure(undefined);
    if (error) return;
    setBusy(true);
    try {
      const data = modulePayload(form);
      if (item)
        await api.updateContent(catalog.modules.endpoint, item.id, {
          ...data,
          updatedAt: item.updatedAt
        });
      else await api.createContent(catalog.modules.endpoint, data);
      navigation.permitNextNavigation();
      navigation.requestNavigation(onSaved);
    } catch (cause) {
      if (cause instanceof ApiClientError && cause.status === 409) setIssue("pricing.errors.stale");
      else setFailure(cause);
      setBusy(false);
    }
  }
  return (
    <>
      <AdminDialog
        open
        title={title}
        isBusy={busy}
        onClose={dismiss}
        size="large"
        footer={
          <div className="actions">
            <Button variant="secondary" type="button" onClick={dismiss} disabled={busy}>
              {t("common.actions.cancel")}
            </Button>
            <Button type="button" disabled={busy} onClick={() => void save()}>
              {t(
                busy
                  ? "common.actions.working"
                  : item
                    ? "pricing.modules.actions.update"
                    : "pricing.modules.actions.create"
              )}
            </Button>
          </div>
        }
      >
        <div className="stack" aria-busy={busy} inert={busy}>
          <PricingModuleEditor form={form} setForm={setForm} canReadMedia={canReadMedia} />
          {issue || failure ? (
            <div role="alert">
              <ErrorState
                message={
                  issue ? t(issue) : localizeAdminError(failure, i18n, "pricing.errors.save")
                }
              />
            </div>
          ) : null}
        </div>
      </AdminDialog>
      {navigation.dialogProps ? <UnsavedChangesDialog {...navigation.dialogProps} /> : null}
    </>
  );
}
