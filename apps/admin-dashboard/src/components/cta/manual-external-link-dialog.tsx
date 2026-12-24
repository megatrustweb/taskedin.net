"use client";

import { useContext, useId, useRef, useState } from "react";
import { initialLink, linkPatch, linkTypes } from "../../features/general/link-draft";
import { CompositionCollectionContext } from "../../features/page-builder/composition-editor/composition-collection-context";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { AdminMessageKey } from "../../i18n/messages/catalog";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import { AdminDialog } from "../admin-dialog";
import { LocalizedField } from "../localized-field";
import { Button, Field, SelectInput, TextInput } from "../ui";
import {
  registerCreatedLink,
  type CmsExternalLinkDestinationOption,
  type CmsExternalLinkType
} from "./use-cms-destination-options";

type Label = { ar: string; en: string };

export function manualLinkPayload(
  type: CmsExternalLinkType,
  url: string,
  label: Label,
  openInNewTab: boolean
) {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const key = "manual_" + Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  const result = linkPatch({
    ...initialLink({ mode: "create" }),
    key,
    type,
    url,
    openInNewTab,
    status: "ACTIVE",
    labelAr: label.ar,
    labelEn: label.en
  });
  if (!result?.url) return;
  // Give unlabeled links a recognizable name without exposing query parameters.
  if (!result.labelEn && !result.labelAr) result.labelEn = new URL(result.url).hostname;
  return result;
}

export function ManualExternalLinkDialog({
  types,
  initialLabel,
  onCancel,
  onCreated
}: Readonly<{
  types: readonly CmsExternalLinkType[];
  initialLabel?: Label;
  onCancel: () => void;
  onCreated: (link: CmsExternalLinkDestinationOption) => void;
}>) {
  const { api, staff } = useAuth();
  const { t } = useOptionalAdminI18n();
  const composition = useContext(CompositionCollectionContext);
  const canWrite = hasPermission(staff, "external_links.write");
  const [type, setType] = useState<CmsExternalLinkType>(() =>
    types.includes("OTHER") ? "OTHER" : (types[0] ?? "OTHER")
  );
  const [url, setUrl] = useState("");
  const [label, setLabel] = useState(initialLabel ?? { ar: "", en: "" });
  const [newTab, setNewTab] = useState(true);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<AdminMessageKey>();
  const formId = useId();
  const lock = useRef(false);
  async function create() {
    if (!canWrite || lock.current || !types.includes(type)) return;
    const payload = manualLinkPayload(type, url, label, newTab);
    if (!payload) {
      setProblem("settings.externalLinks.errors.validation");
      return;
    }
    lock.current = true;
    setBusy(true);
    setProblem(undefined);
    let link: CmsExternalLinkDestinationOption;
    try {
      link = { ...(await api.createExternalLink(payload)), type };
    } catch {
      setProblem("settings.externalLinks.errors.save");
      lock.current = false;
      setBusy(false);
      return;
    }
    registerCreatedLink(api, link);
    onCreated(link);
    composition?.refreshPreview();
  }
  return (
    <AdminDialog
      open
      title={t("common.cta.manualTitle")}
      onClose={onCancel}
      isBusy={busy}
      description={canWrite ? t("common.cta.manualNotice") : undefined}
      footer={
        <>
          <Button type="button" variant="secondary" disabled={busy} onClick={onCancel}>
            {t("common.actions.cancel")}
          </Button>
          {canWrite && (
            <Button type="submit" form={formId} disabled={busy || !url.trim()}>
              {t(busy ? "structure.saving" : "common.cta.manualCreate")}
            </Button>
          )}
        </>
      }
    >
      {canWrite ? (
        <form
          id={formId}
          noValidate
          onChange={() => setProblem(undefined)}
          onSubmit={(event) => {
            event.preventDefault();
            event.stopPropagation();
            void create();
          }}
        >
          <fieldset className="stack cms-manual-link-fields" disabled={busy}>
            <Field label={t("settings.externalLinks.url")}>
              <TextInput
                required
                type="url"
                dir="ltr"
                value={url}
                maxLength={2048}
                placeholder="https://example.com"
                onChange={(event) => setUrl(event.target.value)}
              />
            </Field>
            <LocalizedField
              label={t("settings.externalLinks.label")}
              value={label}
              maxLength={500}
              onChange={(language, value) => setLabel({ ...label, [language]: value })}
            />
            {types.length > 1 && (
              <Field label={t("settings.externalLinks.type")}>
                <SelectInput
                  value={type}
                  onChange={(event) => setType(event.target.value as CmsExternalLinkType)}
                >
                  {types.map((item) => (
                    <option key={item} value={item}>
                      {t(`settings.externalLinks.type.${linkTypes[item]}`)}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            )}
            <label className="row">
              <input
                type="checkbox"
                className="admin-table-checkbox"
                checked={newTab}
                onChange={(event) => setNewTab(event.target.checked)}
              />
              {t("settings.externalLinks.newTab")}
            </label>
            {problem && (
              <div role="alert" className="notice">
                {t(problem)}
              </div>
            )}
          </fieldset>
        </form>
      ) : (
        <p role="status">{t("common.cta.manualAccess")}</p>
      )}
    </AdminDialog>
  );
}
