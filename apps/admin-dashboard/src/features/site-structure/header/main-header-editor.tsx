"use client";
import { useEffect, useRef, useState } from "react";
import {
  isFooterOnlyNavigationItem,
  resolvePublicHeaderConfig,
  type PublicMedia
} from "@taskedin/shared-types-validation";
import { Button, LoadingState } from "../../../components/ui";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { BrandingSettings } from "../../../lib/types";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { AdminMessageKey } from "../../../i18n/messages/catalog";
import { sameEditorBaseline } from "../../editor-safety/editor-dirty-state";
import { useVisualHistory } from "../../editor-safety/visual-history";
import { compositionPreviewImage } from "../../page-builder/composition-editor/composition-media";
import { SiteVisualEditor } from "../site-visual-editor";
import { restoreMenuDraft } from "./header-menu-state";
import { isStructureConflict } from "../structure-shared";
import { useStructureData } from "../use-structure-data";
import { persistHeader, validateHeader, type HeaderDraft } from "./header-state";
import { HeaderControls, type HeaderPanel } from "./header-controls";

interface HeaderProps {
  initialItemId?: string;
  initialLanguage?: "ar" | "en";
}
export function MainHeaderEditor(props: Readonly<HeaderProps>) {
  const { staff, api } = useAuth();
  const { t } = useAdminI18n();
  const data = useStructureData();
  const allowed = hasPermission(staff, "navigation.read");
  const readBrand = allowed && hasPermission(staff, "branding.read");
  const [brand, setBrand] = useState<BrandingSettings | null>(null);
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  function reload() {
    setBrand(null);
    setFailed(false);
    data.reload();
    setRevision((current) => current + 1);
  }
  useEffect(() => {
    if (!readBrand) return;
    let active = true;
    void api.branding().then(
      (value) => {
        if (active) setBrand(value);
      },
      () => {
        if (active) setFailed(true);
      }
    );
    return () => {
      active = false;
    };
  }, [api, revision, readBrand]);
  if (!allowed) return <div className="notice">{t("structure.readOnly")}</div>;
  if (data.error || failed)
    return (
      <div role="alert" className="notice">
        {t("structure.loadFailed")}{" "}
        <Button type="button" onClick={reload}>
          {t("structure.retry")}
        </Button>
      </div>
    );
  if (data.isLoading || (readBrand && !brand)) return <LoadingState />;
  return (
    <HeaderWorkspace
      key={revision}
      {...props}
      brand={readBrand ? brand : null}
      data={data}
      reload={reload}
    />
  );
}

function HeaderWorkspace({
  data,
  brand,
  reload,
  initialItemId,
  initialLanguage
}: Readonly<
  HeaderProps & {
    data: ReturnType<typeof useStructureData>;
    brand: BrandingSettings | null;
    reload: () => void;
  }
>) {
  const { staff, api } = useAuth();
  const { locale, t } = useAdminI18n();
  const canEdit = hasPermission(staff, "navigation.write");
  const canBrand = !!brand && hasPermission(staff, "branding.write");
  const [stamp, setStamp] = useState(brand?.updatedAt);
  const [language, setLanguage] = useState(initialLanguage ?? locale);
  const [baseline, setBaseline] = useState<HeaderDraft>(() => ({
    navigation: data.navigation.filter((item) => !isFooterOnlyNavigationItem(item)),
    header: brand ? resolvePublicHeaderConfig(brand.headerConfig).data : undefined
  }));
  const [draft, setDraft] = useState(baseline);
  const [media, setMedia] = useState<PublicMedia[]>([]);
  const [selected, setSelected] = useState<string | null>(initialItemId ?? null);
  const [panel, setPanel] = useState<HeaderPanel>("items");
  const [message, setMessage] = useState<AdminMessageKey | null>(null);
  const [partial, setPartial] = useState(false);
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const createdIds = useRef(new Map<string, string>());
  const dirty = !sameEditorBaseline(draft, baseline);
  const location = { language, selected, panel };
  const history = useVisualHistory<typeof location & { draft: HeaderDraft }>(
    `header:${staff?.id}:${canEdit}:${canBrand}`,
    (entry) => {
      setSelected(createdIds.current.get(entry.selected ?? "") ?? entry.selected);
      setPanel(entry.panel);
      setLanguage(entry.language);
      applyDraft({
        ...entry.draft,
        navigation: restoreMenuDraft(
          entry.draft.navigation,
          baseline.navigation,
          createdIds.current
        )
      });
    },
    busy || (!canEdit && !canBrand)
  );

  function update(next: HeaderDraft, nextSelected = selected) {
    if (saving.current || (!canEdit && !canBrand) || sameEditorBaseline(draft, next)) return;
    history.record(
      { ...location, draft },
      { ...location, selected: nextSelected, draft: next },
      {
        group: [panel, selected, language].join(":")
      }
    );
    setSelected(nextSelected);
    applyDraft(next);
  }

  function applyDraft(next: HeaderDraft) {
    setMessage(null);
    setPartial(false);
    setDraft(next);
  }
  async function save() {
    if (saving.current || !dirty || (!canEdit && !canBrand)) return;
    if (!canEdit && !sameEditorBaseline(baseline.navigation, draft.navigation)) return;
    if (!canBrand && !sameEditorBaseline(baseline.header, draft.header)) return;
    const invalid = validateHeader(draft);
    if (invalid) {
      setPanel(invalid.id ? "items" : invalid.actions ? "actions" : "settings");
      setSelected(invalid.id);
      if (invalid.language) setLanguage(invalid.language);
      setMessage("structure.shell.review");
      return;
    }
    saving.current = true;
    setBusy(true);
    setMessage(null);
    setPartial(false);
    try {
      const result = await persistHeader(baseline, draft, {
        create: (payload) => api.createNavigationItem(payload),
        remove: (id, version) => api.removeNavigationItem(id, version),
        update: (id, payload) => api.updateNavigationItem(id, payload),
        reorder: (items) => api.reorderNavigation(items),
        saveHeader: async (headerConfig) => {
          if (!stamp) throw Error("Missing header revision");
          const saved = await api.updateBranding({ headerConfig, expectedUpdatedAt: stamp });
          setStamp(saved.updatedAt);
        }
      });
      // A committed removal can no longer be undone as an edit to the old row.
      if (
        baseline.navigation.some(
          (row) => !result.accepted.navigation.some((current) => current.id === row.id)
        )
      ) {
        history.clear();
        createdIds.current.clear();
      }
      for (const [temp, id] of result.createdIds) createdIds.current.set(temp, id);
      setSelected((current) => result.createdIds.get(current ?? "") ?? current);
      setBaseline(result.accepted);
      setDraft(result.remaining);
      setPartial(!!result.error && result.accepted !== baseline);
      setMessage(
        !result.error
          ? "structure.saved"
          : isStructureConflict(result.error)
            ? "structure.conflict"
            : "structure.failed"
      );
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  const referenced = new Set(
    draft.navigation.flatMap((row) => [row.metadata?.featuredMediaId, row.metadata?.iconMediaId])
  );
  return (
    <SiteVisualEditor
      kind="header"
      history={history}
      draft={{ ...draft, media: media.filter((item) => referenced.has(item.id)) }}
      language={language}
      onLanguageChange={setLanguage}
      onReload={reload}
      dirty={dirty}
      busy={busy}
      canWrite={canEdit || canBrand}
      onSave={() => void save()}
    >
      {message && (
        <div className="notice" role={message === "structure.saved" ? "status" : "alert"}>
          {partial && t("structure.shell.partial")} {t(message)}
        </div>
      )}
      <HeaderControls
        {...{
          data,
          draft,
          language,
          setLanguage,
          canEdit,
          canBrand,
          busy,
          update,
          selected,
          setSelected,
          panel,
          setPanel
        }}
        onMedia={(item) => {
          const value = compositionPreviewImage(item, ["IMAGE", "ICON", "LOGO"]);
          if (value)
            setMedia((current) => [...current.filter((row) => row.id !== value.id), value]);
        }}
      />
    </SiteVisualEditor>
  );
}
