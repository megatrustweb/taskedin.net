"use client";

import { useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import type { PublicMedia } from "@taskedin/shared-types-validation";
import { Button, LoadingState } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { AdminMessageKey } from "../../../i18n/messages/catalog";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { FooterSection, MediaFile } from "../../../lib/types";
import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import { useVisualHistory } from "../../editor-safety/visual-history";
import { restoreSiteRows } from "../site-history";
import { isStructureConflict } from "../structure-shared";
import { SiteVisualEditor } from "../site-visual-editor";
import { useStructureData } from "../use-structure-data";
import type { FooterLanguage } from "./footer-state";
import { FooterPanels } from "./footer-panels";
import {
  changedFooterSections,
  firstFooterPanel,
  footerDocument,
  footerIssue,
  footerPreviewDraft,
  footerPreviewMedia,
  replaceFooterSection,
  saveFooterChanges,
  type FooterIssue,
  type FooterTarget
} from "./main-footer-state";
import styles from "./footer-panels.module.css";

interface MainFooterEditorProps {
  initialSectionId?: string;
}

export function MainFooterEditor({ initialSectionId }: Readonly<MainFooterEditorProps>) {
  const { staff } = useAuth();
  const { t } = useAdminI18n();
  const data = useStructureData();
  if (!hasPermission(staff, "navigation.read"))
    return <div className="notice">{t("structure.readOnly")}</div>;
  if (data.isLoading) return <LoadingState />;
  if (data.error || !data.footer.length) {
    return (
      <div className="notice" role="alert">
        {t(data.error ? "structure.loadFailed" : "structure.footer.unavailable")}{" "}
        <Button type="button" onClick={data.reload}>
          {t("structure.retry")}
        </Button>
      </div>
    );
  }
  return (
    <MainFooterWorkspace key={initialSectionId} data={data} initialSectionId={initialSectionId} />
  );
}

function MainFooterWorkspace({
  initialSectionId,
  data
}: Readonly<MainFooterEditorProps & { data: ReturnType<typeof useStructureData> }>) {
  const { api, staff } = useAuth();
  const { locale, t } = useAdminI18n();
  const canWrite = hasPermission(staff, "navigation.write");
  const canReadMedia = hasPermission(staff, "media.read");
  const preferred = useSearchParams().get("language");
  const [language, setLanguage] = useState<FooterLanguage>(
    preferred === "ar" || preferred === "en" ? preferred : locale
  );
  const [baseline, setBaseline] = useState(data.footer);
  const [draft, setDraft] = useState(data.footer);
  const [active, setActive] = useState<FooterTarget | null>(() =>
    firstFooterPanel(draft.find((section) => section.id === initialSectionId) ?? draft[0]!)
  );
  const [media, setMedia] = useState<PublicMedia[]>([]);
  const [issue, setIssue] = useState<FooterIssue>();
  const [message, setMessage] = useState<AdminMessageKey>();
  const [partial, setPartial] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const dirty = changedFooterSections(draft, baseline).length > 0;
  const preview = useMemo(
    () => footerPreviewDraft(draft, media, language),
    [draft, language, media]
  );
  const bars = baseline.filter((row) => footerDocument(row, language).placement === "policy");
  const location = { active, language };
  const history = useVisualHistory<typeof location & { draft: FooterSection[] }>(
    `footer:${staff?.id}:${canWrite}`,
    (entry) => {
      setActive(entry.active);
      setLanguage(entry.language);
      applyDraft(restoreSiteRows(entry.draft, baseline));
    },
    busy || !canWrite
  );

  function onSelectMedia(item: MediaFile) {
    if (!canReadMedia || !canWrite || saving.current) return;
    const projected = footerPreviewMedia(item);
    if (projected)
      setMedia((current) => [...current.filter((entry) => entry.id !== projected.id), projected]);
  }

  function change(item: FooterSection) {
    if (!canWrite || saving.current) return;
    const previous = draft.find((row) => row.id === item.id);
    if (!previous || sameEditorBaseline(previous, item)) return;
    const next = replaceFooterSection(draft, item);
    history.record(
      { ...location, draft },
      { ...location, draft: next },
      {
        group: [item.id, active?.panel, language].join(":")
      }
    );
    applyDraft(next);
  }

  function applyDraft(next: FooterSection[]) {
    setIssue(undefined);
    setMessage(undefined);
    setPartial(false);
    setDraft(next);
  }

  async function save() {
    if (!canWrite || saving.current || !dirty) return;
    setPartial(false);
    const invalid = footerIssue(draft, baseline);
    setIssue(invalid);
    if (invalid) {
      setActive(invalid);
      setLanguage(invalid.language);
      setMessage("structure.invalidFooter");
      return;
    }
    saving.current = true;
    setBusy(true);
    setMessage(undefined);
    try {
      const result = await saveFooterChanges(draft, baseline, (id, payload) =>
        api.updateFooterSection(id, payload)
      );
      setBaseline(result.accepted);
      setDraft(result.remaining);
      if (result.failure) {
        setActive(firstFooterPanel(result.failure.section));
        setPartial(result.accepted !== baseline);
        setMessage(
          isStructureConflict(result.failure.error) ? "structure.conflict" : "structure.failed"
        );
      } else {
        setMessage("structure.saved");
      }
    } finally {
      setBusy(false);
      saving.current = false;
    }
  }

  return (
    <SiteVisualEditor
      kind="footer"
      history={history}
      language={language}
      onLanguageChange={setLanguage}
      draft={preview}
      canWrite={canWrite}
      dirty={dirty}
      busy={busy}
      onSave={() => void save()}
      onReload={data.reload}
    >
      <div className={styles.panels}>
        {message && (
          <div
            className={`notice ${styles.notice}`}
            role={message === "structure.saved" ? "status" : "alert"}
          >
            {partial && <p>{t("structure.footer.partial")}</p>}
            {t(message)}
          </div>
        )}
        <small className="muted">{t("structure.independent")}</small>
        {draft.map((section, index) => (
          <FooterPanels
            key={section.id}
            baseline={baseline[index]!}
            section={section}
            active={active}
            issue={issue}
            onOpen={setActive}
            readOnly={!canWrite || busy}
            onChange={change}
            hasPolicyBar={bars.length > 0}
            showName={draft.length - bars.length > 1 || bars.length > 1}
            context={{
              documents: { ar: section.contentAr, en: section.contentEn },
              language,
              onLanguageChange: setLanguage,
              onChange: ({ ar, en }) => change({ ...section, contentAr: ar, contentEn: en }),
              links: data.links,
              navigation: data.navigation,
              canReadMedia,
              onSelectMedia
            }}
          />
        ))}
      </div>
    </SiteVisualEditor>
  );
}
