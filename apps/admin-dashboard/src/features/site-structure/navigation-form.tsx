"use client";

import { useState, type FormEvent } from "react";
import { CmsDestinationPicker } from "../../components/cta/cms-destination-picker";
import { LocalizedField } from "../../components/localized-field";
import { Field, SelectInput } from "../../components/ui";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { useAuth } from "../../lib/auth-context";
import type { NavigationItem } from "../../lib/types";
import { StructureEditorLayout } from "./structure-editor-layout";
import { StructureVisibility } from "./structure-shared";
import {
  navigationDescendants,
  navigationDestination,
  navigationTreeRows,
  replaceNavigationDestination
} from "./structure-state";
import { useStructureForm } from "./use-structure-form";
import type { useStructureData } from "./use-structure-data";
import styles from "./structure.module.css";

export function NavigationForm({
  initial,
  language,
  data,
  canWrite,
  onSaved,
  onReload,
  onEdit
}: Readonly<{
  initial?: NavigationItem;
  language: "ar" | "en";
  data: ReturnType<typeof useStructureData>;
  canWrite: boolean;
  onSaved: (item: NavigationItem) => void;
  onReload: () => void;
  onEdit?: () => void;
}>) {
  const { api } = useAuth();
  const { locale, t } = useAdminI18n();
  const [fieldLanguage, setFieldLanguage] = useState(language);
  const form = useStructureForm(
    {
      labelAr: initial?.labelAr ?? "",
      labelEn: initial?.labelEn ?? "",
      pageId: initial?.pageId ?? null,
      externalLinkId: initial?.externalLinkId ?? null,
      url: initial?.url ?? null,
      parentId: initial?.parentId ?? null,
      visibleInAr: initial?.visibleInAr ?? true,
      visibleInEn: initial?.visibleInEn ?? true
    },
    onEdit
  );
  const descendants = initial
    ? navigationDescendants(data.navigation, initial.id)
    : new Set<string>();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    if (!form.value.labelAr.trim() || !form.value.labelEn.trim()) {
      setFieldLanguage(!form.value.labelAr.trim() ? "ar" : "en");
      form.setError("structure.required");
      return;
    }
    if (!form.value.pageId && !form.value.externalLinkId && !form.value.url) {
      form.setError("structure.noDestination");
      return;
    }
    if (!event.currentTarget.reportValidity()) return;
    await form.save(
      () =>
        initial
          ? api.updateNavigationItem(initial.id, {
              ...form.value,
              expectedVersion: initial.version
            })
          : api.createNavigationItem(form.value),
      onSaved
    );
  }
  return (
    <StructureEditorLayout
      kind="navigation"
      editing={Boolean(initial)}
      busy={form.busy}
      error={form.error}
      canWrite={canWrite}
      language={fieldLanguage}
      onLanguageChange={setFieldLanguage}
      onSubmit={(event) => void submit(event)}
      dialogProps={form.guard.dialogProps}
      onReload={() => form.guard.requestNavigation(onReload)}
    >
      <div className={styles.editorGrid}>
        <section className={`panel ${styles.contentPanel}`}>
          <h2>{t("structure.identity")}</h2>
          <LocalizedField
            label={t("structure.label")}
            language={fieldLanguage}
            onLanguageChange={setFieldLanguage}
            required
            value={{ ar: form.value.labelAr, en: form.value.labelEn }}
            errors={
              form.error === "structure.required"
                ? {
                    ar: !form.value.labelAr.trim() ? t("structure.required") : undefined,
                    en: !form.value.labelEn.trim() ? t("structure.required") : undefined
                  }
                : undefined
            }
            onChange={(selected, value) =>
              form.update((current) => ({
                ...current,
                [selected === "ar" ? "labelAr" : "labelEn"]: value
              }))
            }
          />
          <CmsDestinationPicker
            label={t("structure.destination")}
            allowDirectHttp
            options={data.options}
            isLoading={data.isLoading}
            value={navigationDestination(form.value, data.links)}
            onChange={(value) =>
              form.update((current) => replaceNavigationDestination(current, value, data.links))
            }
          />
        </section>
        <section className={`panel ${styles.contentPanel}`}>
          <h2>{t("structure.settings")}</h2>
          <Field label={t("structure.parent")}>
            <SelectInput
              value={form.value.parentId ?? ""}
              onChange={(event) =>
                form.update((current) => ({ ...current, parentId: event.target.value || null }))
              }
            >
              <option value="">{t("structure.root")}</option>
              {navigationTreeRows(data.navigation)
                .filter(({ item }) => !descendants.has(item.id))
                .map(({ item, depth }) => (
                  <option
                    key={item.id}
                    value={item.id}
                  >{`${"— ".repeat(depth)}${locale === "ar" ? item.labelAr : item.labelEn}`}</option>
                ))}
            </SelectInput>
          </Field>
          <StructureVisibility
            value={form.value}
            onChange={(visibility) => form.update((current) => ({ ...current, ...visibility }))}
          />
          <p className="muted">{t("structure.immediate")}</p>
        </section>
      </div>
    </StructureEditorLayout>
  );
}
