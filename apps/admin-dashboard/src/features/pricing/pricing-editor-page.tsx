"use client";

import { useRouter } from "next/navigation";
import { useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { PricingDeleteDialog } from "./pricing-delete-dialog";
import {
  blankPricingPlanForm,
  pricingPlanFormFromPlan,
  pricingPlanPayload,
  pricingPlanValidationKey
} from "../../components/admin/pricing-plan-form";
import { AdminContentSkeleton } from "../../components/shell/admin-content-skeleton";
import { Button, ErrorState, LinkButton, PageHeading } from "../../components/ui";
import { localizeAdminError } from "../../i18n/admin-errors";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../../lib/auth-context";
import { canPublishPricingPlan } from "../../lib/pricing-helpers";
import { sameEditorBaseline } from "../editor-safety/editor-dirty-state";
import { UnsavedChangesDialog } from "../editor-safety/unsaved-changes-dialog";
import { useEditorNavigationGuard } from "../editor-safety/use-editor-navigation-guard";

import { PlanWorkspace } from "./pricing-plan-preview";
import { catalog, usePricingData } from "./use-pricing-data";

type Version = { id: string; updatedAt: string; nameAr: string; nameEn: string };

function Editor<T extends object>({
  kind,
  item,
  initial,
  validate,
  payload,
  children
}: Readonly<{
  kind: "plans";
  item?: Version;
  initial: () => T;
  validate: (form: T) => AdminMessageKey | null;
  payload: (form: T) => object;
  children: (form: T, setForm: Dispatch<SetStateAction<T>>) => ReactNode;
}>) {
  const { api } = useAuth();
  const router = useRouter();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const [baseline, setBaseline] = useState(initial);
  const [form, setForm] = useState(baseline);
  const [record, setRecord] = useState(item);
  const [deleting, setDeleting] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AdminMessageKey | null>(null);
  const [failure, setFailure] = useState<unknown>();
  const [saved, setSaved] = useState(false);
  const title = t(`pricing.${kind}.editor.${item ? "edit" : "create"}`);
  const dirty = !sameEditorBaseline(form, baseline);
  const navigation = useEditorNavigationGuard([{ id: "pricing-editor", label: title, dirty }]);
  const { href, endpoint } = catalog[kind];

  async function save() {
    if (busy) return;
    const issue = validate(form);
    setError(issue);
    setFailure(undefined);
    setSaved(false);
    if (issue) return;
    setBusy(true);
    try {
      if (item) {
        const result = await api.updateContent<Version>(endpoint, item.id, {
          ...payload(form),
          updatedAt: record?.updatedAt
        });
        setRecord(result);
        setBaseline(form);
        setSaved(true);
        setBusy(false);
      } else {
        const result = await api.createContent<Version>(endpoint, payload(form));
        const target = `${href}/${encodeURIComponent(result.id)}`;
        navigation.permitNextNavigation();
        navigation.requestNavigation(() => router.replace(target), target);
      }
    } catch (cause) {
      if (cause instanceof ApiClientError && cause.status === 409) {
        setError(item ? "pricing.errors.stale" : "pricing.validation.duplicate");
      } else setFailure(cause);
      setBusy(false);
    }
  }

  return (
    <div className="page-authoring-page">
      <PageHeading
        title={title}
        description={t(`pricing.${kind}.description`)}
        actions={
          <>
            <LinkButton href={href} variant="secondary">
              {t("pricing.back")}
            </LinkButton>
            <Button type="button" disabled={busy} onClick={() => void save()}>
              {busy
                ? t("common.actions.working")
                : t(`pricing.${kind}.actions.${item ? "update" : "create"}`)}
            </Button>
          </>
        }
      />
      {saved && !dirty ? (
        <div className="notice success" role="status">
          {t(`pricing.${kind}.feedback.updated`)}
        </div>
      ) : null}
      {error || failure ? (
        <div role="alert">
          <ErrorState
            message={error ? t(error) : localizeAdminError(failure, i18n, "pricing.errors.save")}
          />
        </div>
      ) : null}
      <div inert={busy} aria-busy={busy}>
        {children(form, setForm)}
      </div>
      {record ? (
        <div className="panel stack">
          <p className="muted">{t("pricing.delete.plan")}</p>
          <div>
            <Button
              type="button"
              variant="danger"
              disabled={busy}
              onClick={() => setDeleting(true)}
            >
              {t("pricing.delete.confirm")}
            </Button>
          </div>
        </div>
      ) : null}
      {deleting && record ? (
        <PricingDeleteDialog
          item={record}
          kind="plans"
          onClose={() => setDeleting(false)}
          onDeleted={() => {
            setDeleting(false);
            setBusy(true);
            navigation.permitNextNavigation();
            navigation.requestNavigation(() => router.replace(href), href);
          }}
        />
      ) : null}
      {navigation.dialogProps ? <UnsavedChangesDialog {...navigation.dialogProps} /> : null}
    </div>
  );
}

function nextOrder(items: { ordering: number }[]) {
  return items.reduce((value, item) => Math.max(value, item.ordering + 1), 0);
}

export function PricingEditorPage({ kind, id }: Readonly<{ kind: "plans"; id?: string }>) {
  const { t } = useAdminI18n();
  const { data, canRead, failed, retry } = usePricingData(kind, true);
  const back = (
    <LinkButton variant="secondary" href={catalog[kind].href}>
      {t("pricing.back")}
    </LinkButton>
  );
  if (!canRead) return <ErrorState message={t("pricing.errors.access")} />;
  if (failed)
    return (
      <div className="stack">
        <ErrorState message={t("common.errors.loadFailed")} />
        <div className="actions">
          {back}
          <Button type="button" onClick={retry}>
            {t("common.actions.retry")}
          </Button>
        </div>
      </div>
    );
  if (!data) return <AdminContentSkeleton variant="page-form" />;
  const { modules, plans, requestTypes } = data;
  const missing = (
    <div className="stack">
      <ErrorState message={t("common.errors.notFound")} />
      <div>{back}</div>
    </div>
  );
  const plan = plans.find((entry) => entry.id === id);
  if (id && !plan) return missing;
  return (
    <Editor
      kind={kind}
      item={plan}
      initial={() =>
        plan ? pricingPlanFormFromPlan(plan) : blankPricingPlanForm(nextOrder(plans))
      }
      validate={(form) => {
        const issue = pricingPlanValidationKey(form);
        if (issue) return issue;
        if (plans.some((item) => item.id !== id && item.key === form.key.trim()))
          return "pricing.validation.duplicate";
        if (form.status === "PUBLISHED" && !canPublishPricingPlan(plans, id))
          return "pricing.validation.planCount";
        if (
          form.pricingType === "REQUEST_QUOTE" &&
          form.quoteRequestTypeId &&
          !requestTypes.some((type) => type.id === form.quoteRequestTypeId)
        )
          return "pricing.validation.requestType";
        return null;
      }}
      payload={pricingPlanPayload}
    >
      {(form, setForm) => (
        <PlanWorkspace
          form={form}
          setForm={setForm}
          editingId={id ?? null}
          modules={modules}
          requestTypes={requestTypes}
        />
      )}
    </Editor>
  );
}
