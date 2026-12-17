"use client";

import { useState, type FormEvent } from "react";
import {
  legacyPublicFooterContentSchema,
  publicFooterContentSchema
} from "@taskedin/shared-types-validation";
import { LocalizedField } from "../../../components/localized-field";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { FooterSection } from "../../../lib/types";
import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import { StructureEditorLayout } from "../structure-editor-layout";
import { StructureVisibility } from "../structure-shared";
import { useStructureForm } from "../use-structure-form";
import type { useStructureData } from "../use-structure-data";
import { FooterContentEditor } from "./footer-content-editor";
import type { FooterDocuments } from "./footer-state";
import styles from "../structure.module.css";

export function FooterForm({
  initial,
  language: initialLanguage,
  data,
  canWrite,
  onSaved,
  onReload,
  onEdit
}: Readonly<{
  initial?: FooterSection;
  language: "ar" | "en";
  data: ReturnType<typeof useStructureData>;
  canWrite: boolean;
  onSaved: (item: FooterSection) => void;
  onReload: () => void;
  onEdit?: () => void;
}>) {
  const { api, staff } = useAuth();
  const { t } = useAdminI18n();
  const [language, setLanguage] = useState(initialLanguage);
  const form = useStructureForm(
    {
      titleAr: initial?.titleAr ?? "",
      titleEn: initial?.titleEn ?? "",
      visibleInAr: initial?.visibleInAr ?? true,
      visibleInEn: initial?.visibleInEn ?? true,
      documents: {
        ar: initial?.contentAr ?? { version: 1 },
        en: initial?.contentEn ?? { version: 1 }
      } as FooterDocuments
    },
    onEdit
  );
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canWrite) return;
    for (const selected of ["ar", "en"] as const) {
      const current = form.value.documents[selected];
      const baseline = form.baseline.documents[selected];
      if (initial && sameEditorBaseline(current, baseline)) continue;
      const parsed = (
        current.version === 1 ? publicFooterContentSchema : legacyPublicFooterContentSchema
      ).safeParse(current);
      if (!parsed.success) {
        setLanguage(selected);
        form.setError("structure.invalidFooter");
        return;
      }
    }
    if (!event.currentTarget.reportValidity()) return;
    const { documents, ...fields } = form.value;
    const payload = { ...fields, contentAr: documents.ar, contentEn: documents.en };
    await form.save(
      () =>
        initial
          ? api.updateFooterSection(initial.id, { ...payload, expectedVersion: initial.version })
          : api.createFooterSection(payload),
      onSaved
    );
  }
  return (
    <StructureEditorLayout
      kind="footer"
      editing={Boolean(initial)}
      busy={form.busy}
      error={form.error}
      canWrite={canWrite}
      language={language}
      onLanguageChange={setLanguage}
      dialogProps={form.guard.dialogProps}
      onSubmit={(event) => void submit(event)}
      onReload={() => form.guard.requestNavigation(onReload)}
    >
      <div className={styles.collection}>
        <section className={`panel ${styles.contentPanel}`}>
          <h2>{t("structure.identity")}</h2>
          <LocalizedField
            label={t("structure.name")}
            language={language}
            onLanguageChange={setLanguage}
            value={{ ar: form.value.titleAr, en: form.value.titleEn }}
            onChange={(selected, value) =>
              form.update((current) => ({
                ...current,
                [selected === "ar" ? "titleAr" : "titleEn"]: value
              }))
            }
          />
          <StructureVisibility
            value={form.value}
            onChange={(visibility) => form.update((current) => ({ ...current, ...visibility }))}
          />
        </section>
        <FooterContentEditor
          context={{
            documents: form.value.documents,
            language,
            onLanguageChange: setLanguage,
            navigation: data.navigation,
            links: data.links,
            canReadMedia: hasPermission(staff, "media.read"),
            onChange: (documents) => form.update((current) => ({ ...current, documents }))
          }}
        />
      </div>
    </StructureEditorLayout>
  );
}
