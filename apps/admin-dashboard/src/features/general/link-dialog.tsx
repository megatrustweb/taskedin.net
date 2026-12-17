"use client";
import { useRef, useState } from "react";
import { managedLinkTypes } from "@taskedin/shared-types-validation";
import { AdminDialog } from "../../components/admin-dialog";
import { LocalizedField } from "../../components/localized-field";
import { Button, Field, TextInput, SelectInput } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { formatAdminDomainLabel } from "../../i18n/domain-labels";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import { ApiClientError } from "../../lib/api-client";
import { useAuth } from "../../lib/auth-context";
import type { ExternalLink } from "../../lib/types";
import { sameEditorBaseline } from "../editor-safety/editor-dirty-state";
import { useEditorNavigationGuard } from "../editor-safety/use-editor-navigation-guard";
import { UnsavedChangesDialog } from "../editor-safety/unsaved-changes-dialog";
import { initialLink, linkPatch, linkTypes, statuses, type LinkRequest } from "./link-draft";
import styles from "./general.module.css";

export function LinkDialog({
  request,
  links,
  close,
  saved
}: Readonly<{
  request: LinkRequest;
  links: ExternalLink[];
  close: () => void;
  saved: (item: ExternalLink) => void;
}>) {
  const { api } = useAuth();
  const i18n = useAdminI18n();
  const { t } = i18n;
  const { item, mode } = request;
  const archive = mode === "archive";
  const [form, setForm] = useState(() => initialLink(request));
  const [problem, setProblem] = useState<AdminMessageKey>();
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const title = t(
    archive
      ? "general.archive"
      : item
        ? "settings.externalLinks.edit"
        : "settings.externalLinks.add"
  );
  const dirty = !archive && !sameEditorBaseline(initialLink(request), form);
  const guard = useEditorNavigationGuard([{ id: "link", dirty, label: title }]);
  const dismiss = () => guard.requestNavigation(close);

  async function submit() {
    if (lock.current || (!archive && !dirty)) return;
    const payload = linkPatch(form, item);
    if (!payload) {
      setProblem(
        form.status === "ACTIVE" && !form.url?.trim()
          ? "general.linkRequired"
          : "settings.externalLinks.errors.validation"
      );
      return;
    }
    if (!item && links.some((row) => row.key === payload.key)) {
      setProblem("general.keyUsed");
      return;
    }
    lock.current = true;
    setBusy(true);
    setProblem(undefined);
    try {
      const updated = item
        ? await api.updateExternalLink(item.id, payload)
        : await api.createExternalLink(payload);
      saved(updated);
    } catch (reason) {
      setProblem(
        reason instanceof ApiClientError && reason.status === 409
          ? item
            ? "structure.conflict"
            : "general.keyUsed"
          : "settings.externalLinks.errors.save"
      );
    } finally {
      lock.current = false;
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
        description={item ? t(archive ? "general.archiveNotice" : "general.linkUpdate") : undefined}
        footer={
          <>
            <Button type="button" disabled={busy} variant="secondary" onClick={dismiss}>
              {t("common.actions.cancel")}
            </Button>
            <Button
              type="submit"
              form="general-link"
              variant={archive ? "danger" : "primary"}
              disabled={busy || (!dirty && !archive)}
            >
              {t(
                busy
                  ? "structure.saving"
                  : archive
                    ? "common.actions.archive"
                    : item
                      ? "common.actions.save"
                      : "settings.externalLinks.add"
              )}
            </Button>
          </>
        }
      >
        <form
          id="general-link"
          className={styles.form}
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          {problem && (
            <div className="notice" role="alert">
              {t(problem)}
            </div>
          )}
          {archive ? (
            <code dir="ltr">{form.key}</code>
          ) : (
            <fieldset disabled={busy} className={styles.formFields} aria-label={title}>
              <div className={styles.pair}>
                <Field label={t("settings.externalLinks.key")}>
                  <TextInput
                    maxLength={80}
                    dir="ltr"
                    required
                    readOnly={!!item}
                    value={form.key}
                    onChange={(event) => setForm({ ...form, key: event.target.value })}
                  />
                </Field>
                <Field label={t("settings.externalLinks.type")}>
                  <SelectInput
                    value={form.type}
                    onChange={(event) => setForm({ ...form, type: event.target.value })}
                  >
                    {managedLinkTypes.map((type) => (
                      <option key={type} value={type}>
                        {t(`settings.externalLinks.type.${linkTypes[type]}`)}
                      </option>
                    ))}
                  </SelectInput>
                </Field>
              </div>
              {!item && <small>{t("general.linkHint")}</small>}
              <LocalizedField
                label={t("settings.externalLinks.label")}
                maxLength={500}
                value={{ ar: form.labelAr ?? "", en: form.labelEn ?? "" }}
                onChange={(language, text) =>
                  setForm({ ...form, [language === "ar" ? "labelAr" : "labelEn"]: text })
                }
              />
              <Field label={t("settings.externalLinks.url")}>
                <TextInput
                  dir="ltr"
                  type="url"
                  maxLength={2048}
                  value={form.url ?? ""}
                  onChange={(event) => setForm({ ...form, url: event.target.value })}
                />
              </Field>
              <Field label={t("settings.externalLinks.status")}>
                <SelectInput
                  value={form.status}
                  onChange={(event) =>
                    setForm({ ...form, status: event.target.value as ExternalLink["status"] })
                  }
                >
                  {statuses
                    .filter((status) => status !== "ARCHIVED" || item?.status === "ARCHIVED")
                    .map((status) => (
                      <option key={status} value={status}>
                        {formatAdminDomainLabel(`status.${status}`, i18n)}
                      </option>
                    ))}
                </SelectInput>
              </Field>
              <div className={styles.actions}>
                {(["openInNewTab", "visibleInAr", "visibleInEn"] as const).map((key) => (
                  <label key={key} className={styles.check}>
                    <input
                      className="admin-table-checkbox"
                      type="checkbox"
                      checked={form[key]}
                      onChange={(event) => setForm({ ...form, [key]: event.target.checked })}
                    />
                    {t(
                      key === "openInNewTab"
                        ? "settings.externalLinks.newTab"
                        : key === "visibleInAr"
                          ? "settings.externalLinks.visibleAr"
                          : "settings.externalLinks.visibleEn"
                    )}
                  </label>
                ))}
              </div>
            </fieldset>
          )}
        </form>
      </AdminDialog>
      {guard.dialogProps && <UnsavedChangesDialog {...guard.dialogProps} />}
    </>
  );
}
