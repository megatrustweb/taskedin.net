"use client";

import { resolvePricingModuleIcon } from "@taskedin/shared-types-validation/block-icons";
import { useEffect, useState } from "react";
import { useAuth } from "../../lib/auth-context";
import { hasPermission } from "../../lib/rbac";
import type { CmsPage } from "../../lib/types";
import { BlockIconPicker } from "../../components/widgets/block-icon-picker";
import { LocalizedField } from "../../components/localized-field";
import { MediaPicker } from "../../components/media/media-picker";
import { Button, Field, SelectInput, TextInput } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import styles from "./pricing-catalog.module.css";
import type { LinkKind, PricingModuleForm } from "./pricing-module-form";

export function PricingModuleEditor({
  form,
  setForm,
  canReadMedia
}: Readonly<{
  form: PricingModuleForm;
  setForm: (form: PricingModuleForm) => void;
  canReadMedia: boolean;
}>) {
  const { t, locale } = useAdminI18n();
  const { api, staff } = useAuth();
  const canBrowsePages = hasPermission(staff, "pages.read");
  const [pages, setPages] = useState<CmsPage[]>();
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (form.linkKind !== "page" || !canBrowsePages || pages) return;
    let current = true;
    void api
      .pageOptions()
      .then((result) => {
        if (current) {
          setFailed(false);
          setPages(result.filter((page) => page.status === "PUBLISHED"));
        }
      })
      .catch(() => {
        if (current) setFailed(true);
      });
    return () => {
      current = false;
    };
  }, [api, canBrowsePages, pages, form.linkKind, attempt]);
  const icon = resolvePricingModuleIcon({
    nameAr: form.name.ar,
    nameEn: form.name.en,
    iconKey: form.iconKey || null
  });
  return (
    <section className="pricing-admin-editor">
      <div className={styles.pair}>
        <div>
          <LocalizedField
            required
            maxLength={1000}
            label={t("content.fieldGroups.name")}
            value={form.name}
            onChange={(language, value) =>
              setForm({ ...form, name: { ...form.name, [language]: value } })
            }
          />
        </div>
        <Field label={t("pricing.modules.fields.ordering")}>
          <TextInput
            type="number"
            step="1"
            min="0"
            dir="ltr"
            value={form.ordering}
            onChange={(event) => setForm({ ...form, ordering: event.target.value })}
          />
        </Field>
      </div>
      <LocalizedField
        label={t("pricing.modules.fields.tooltip")}
        kind="textarea"
        maxLength={1000}
        rows={3}
        value={form.tooltip}
        onChange={(language, value) =>
          setForm({ ...form, tooltip: { ...form.tooltip, [language]: value } })
        }
      />
      <div className={styles.pair}>
        <div>
          <BlockIconPicker
            label={t("pricing.modules.icon")}
            value={icon}
            onReset={() => setForm({ ...form, iconKey: "" })}
            onChange={(iconKey) => setForm({ ...form, iconKey })}
          />
          <p className={styles.help}>{t("pricing.modules.iconHelp")}</p>
        </div>
        {canReadMedia ? (
          <MediaPicker
            label={t("pricing.modules.image")}
            recommendedSize="96 × 96"
            value={form.iconMediaId}
            allowedCategories={["IMAGE", "ICON", "LOGO"]}
            onChange={(iconMediaId) => setForm({ ...form, iconMediaId })}
          />
        ) : (
          <p className="muted">{t("pricing.modules.noMediaAccess")}</p>
        )}
      </div>
      <div className={styles.pair}>
        <Field label={t("pricing.modules.link")}>
          <SelectInput
            value={form.linkKind}
            onChange={(event) => setForm({ ...form, linkKind: event.target.value as LinkKind })}
          >
            <option value="none">{t("pricing.modules.noLink")}</option>
            {canBrowsePages || form.linkPageId ? (
              <option value="page">{t("pricing.modules.page")}</option>
            ) : null}
            <option value="external">{t("pricing.modules.url")}</option>
          </SelectInput>
        </Field>
        {form.linkKind === "page" ? (
          <div>
            <Field label={t("pricing.modules.page")} hint={t("pricing.modules.unpublished")}>
              <SelectInput
                required
                disabled={!canBrowsePages || !pages}
                value={form.linkPageId}
                onChange={(event) => setForm({ ...form, linkPageId: event.target.value })}
              >
                <option value="">{t("pricing.modules.newPage")}</option>
                {form.linkPageId && !pages?.some((page) => page.id === form.linkPageId) ? (
                  <option value={form.linkPageId}>{t("pricing.modules.unlisted")}</option>
                ) : null}
                {pages?.map((page) => (
                  <option key={page.id} value={page.id}>
                    {locale === "ar" ? page.titleAr : page.titleEn} · /
                    {locale === "ar" ? page.slugAr : page.slugEn}
                  </option>
                ))}
              </SelectInput>
            </Field>
            {failed ? (
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setFailed(false);
                  setAttempt((n) => n + 1);
                }}
              >
                {t("common.actions.retry")}
              </Button>
            ) : null}
          </div>
        ) : form.linkKind === "external" ? (
          <Field label={t("pricing.modules.url")}>
            <TextInput
              dir="ltr"
              required
              type="url"
              maxLength={2048}
              value={form.linkUrl}
              onChange={(event) => setForm({ ...form, linkUrl: event.target.value })}
            />
          </Field>
        ) : null}
      </div>
    </section>
  );
}
