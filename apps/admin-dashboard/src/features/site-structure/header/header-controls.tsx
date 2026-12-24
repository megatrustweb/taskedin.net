"use client";

import {
  Plus,
  MousePointerClick,
  ChevronRight,
  ChevronLeft,
  Menu,
  SlidersHorizontal
} from "lucide-react";
import {
  resolvePublicNavigationMetadata,
  type PublicNavigationMetadata
} from "@taskedin/shared-types-validation";
import { HeaderActionsEditor } from "../../../components/admin/header-actions-editor";
import { LocalizedField } from "../../../components/localized-field";
import { CmsDestinationPicker } from "../../../components/cta/cms-destination-picker";
import { MediaPicker } from "../../../components/media/media-picker";
import { Button, Field, SelectInput } from "../../../components/ui";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import { useAuth } from "../../../lib/auth-context";
import { hasPermission } from "../../../lib/rbac";
import type { MediaFile, NavigationItem } from "../../../lib/types";
import { StructureVisibility } from "../structure-shared";
import {
  navigationDescendants,
  navigationDestination,
  navigationTreeRows,
  replaceNavigationDestination
} from "../structure-state";
import type { useStructureData } from "../use-structure-data";
import { replaceItem, type HeaderDraft } from "./header-state";
import { HeaderMenuList } from "./header-menu-list";
import { newMenuItem, removeMenuItem } from "./header-menu-state";
import { HeaderRemoveButton } from "./header-remove-button";
import { HeaderSettings } from "./header-settings";
import styles from "./header-controls.module.css";

export type HeaderPanel = "items" | "settings" | "actions";

interface Props {
  data: ReturnType<typeof useStructureData>;
  draft: HeaderDraft;
  language: "ar" | "en";
  setLanguage: (language: "ar" | "en") => void;
  canEdit: boolean;
  canBrand: boolean;
  busy: boolean;
  update: (draft: HeaderDraft, selected?: string | null) => void;
  selected: string | null;
  setSelected: (id: string | null) => void;
  panel: HeaderPanel;
  setPanel: (name: HeaderPanel) => void;
  onMedia: (item: MediaFile) => void;
}
export function HeaderControls(props: Readonly<Props>) {
  const { t } = useAdminI18n();
  const {
    data,
    panel,
    setPanel,
    draft,
    update,
    language,
    setLanguage,
    selected,
    canEdit,
    canBrand,
    busy
  } = props;
  const { header, navigation } = draft;
  const item = navigation.find((row) => row.id === selected);
  return (
    <div className={styles.controls}>
      <div className={styles.tabs}>
        {(
          [
            ["items", Menu, "structure.shell.items"],
            ["actions", MousePointerClick, "structure.shell.actions"],
            ["settings", SlidersHorizontal, "structure.shell.headerSettings"]
          ] as const
        ).map(([key, Icon, label]) => (
          <button
            type="button"
            key={key}
            aria-pressed={panel === key}
            onClick={() => setPanel(key)}
          >
            <Icon size={16} aria-hidden />
            {t(label)}
          </button>
        ))}
      </div>
      {panel === "items" ? (
        item ? (
          <ItemEditor {...props} key={item.id} item={item} />
        ) : (
          <>
            {canEdit && (
              <Button
                type="button"
                disabled={busy}
                onClick={() => {
                  const item = newMenuItem(navigation);
                  update({ ...draft, navigation: [...navigation, item] }, item.id);
                }}
              >
                <Plus aria-hidden size={17} />
                {t("structure.create.navigation")}
              </Button>
            )}
            <HeaderMenuList
              navigation={navigation}
              language={language}
              editable={canEdit && !busy}
              select={props.setSelected}
              reorder={(siblings) => {
                const moved = new Map(siblings.map((row) => [row.id, row]));
                update({ ...draft, navigation: navigation.map((row) => moved.get(row.id) ?? row) });
              }}
            />
          </>
        )
      ) : header ? (
        <fieldset className={styles.stack} disabled={busy || !canBrand}>
          {!canBrand && <small>{t("structure.shell.brandingAccess")}</small>}
          {panel === "actions" ? (
            <HeaderActionsEditor
              actions={header.actions}
              language={language}
              setLanguage={setLanguage}
              options={data.options}
              onChange={(actions) => {
                if (canBrand && !busy) update({ ...draft, header: { ...header, actions } });
              }}
            />
          ) : (
            <HeaderSettings
              header={header}
              disabled={busy || !canBrand}
              language={language}
              setLanguage={setLanguage}
              onChange={(header) => update({ ...draft, header })}
            />
          )}
        </fieldset>
      ) : (
        <p className="muted">{t("structure.shell.brandingAccess")}</p>
      )}
      {!canEdit && canBrand && panel === "items" && <small>{t("structure.readOnly")}</small>}
    </div>
  );
}

function ItemEditor({
  item,
  draft,
  data,
  language,
  setLanguage,
  canEdit,
  busy,
  onMedia,
  update,
  setSelected
}: Readonly<Props & { item: NavigationItem }>) {
  const { staff } = useAuth();
  const { t, direction } = useAdminI18n();
  const Back = direction === "rtl" ? ChevronRight : ChevronLeft;
  const change = (next: NavigationItem) =>
    update({ ...draft, navigation: replaceItem(draft.navigation, next) });
  const descendants = navigationDescendants(draft.navigation, item.id);
  const metadata = resolvePublicNavigationMetadata(item.metadata ?? {}).data;
  const configure = (patch: Partial<PublicNavigationMetadata>) =>
    change({ ...item, metadata: { ...metadata, ...patch } });
  const mega = metadata.presentation === "megaMenu";
  const inheritedIcon =
    draft.navigation.find((row) => row.id === item.parentId)?.metadata?.presentation ===
      "megaMenu" &&
    data.options.pages.some((row) => row.id === item.pageId && row.purpose === "FEATURE_DETAIL");
  return (
    <div className={styles.stack}>
      <div className={styles.itemActions}>
        <Button type="button" variant="secondary" onClick={() => setSelected(null)}>
          <Back size={17} aria-hidden />
          {t("structure.shell.back")}
        </Button>
        {canEdit && (
          <HeaderRemoveButton
            busy={busy}
            name={(language === "ar" ? item.labelAr : item.labelEn) || item.labelEn || item.labelAr}
            hasChildren={descendants.size > 1}
            onRemove={() =>
              update({ ...draft, navigation: removeMenuItem(draft.navigation, item) }, null)
            }
          />
        )}
      </div>
      <fieldset className={styles.stack} disabled={!canEdit || busy}>
        <div className={styles.group}>
          <LocalizedField
            id={`header-${item.id}-label`}
            required
            label={t("structure.label")}
            language={language}
            onLanguageChange={setLanguage}
            value={{ ar: item.labelAr, en: item.labelEn }}
            onChange={(lang, value) =>
              change({ ...item, [lang === "ar" ? "labelAr" : "labelEn"]: value })
            }
          />
          <CmsDestinationPicker
            label={t("structure.destination")}
            allowDirectHttp
            options={data.options}
            isLoading={data.isLoading}
            value={navigationDestination(item, data.links)}
            onChange={(value) => change(replaceNavigationDestination(item, value, data.links))}
          />
          <Field label={t("structure.parent")}>
            <SelectInput
              value={item.parentId ?? ""}
              onChange={(event) => change({ ...item, parentId: event.target.value || null })}
            >
              <option value="">{t("structure.root")}</option>
              {navigationTreeRows(draft.navigation)
                .filter((row) => !descendants.has(row.item.id))
                .map((row) => (
                  <option key={row.item.id} value={row.item.id}>
                    {language === "ar" ? row.item.labelAr : row.item.labelEn}
                  </option>
                ))}
            </SelectInput>
          </Field>
          <StructureVisibility value={item} onChange={(next) => change({ ...item, ...next })} />
        </div>
        <details className={styles.advanced}>
          <summary>{t("structure.shell.menuOptions")}</summary>
          <div className={styles.group}>
            <Field label={t("structure.shell.menuStyle")}>
              <SelectInput
                value={metadata.presentation}
                onChange={(event) =>
                  configure({
                    presentation: event.target.value as PublicNavigationMetadata["presentation"]
                  })
                }
              >
                <option value="default">{t("structure.shell.standard")}</option>
                <option value="megaMenu">{t("structure.shell.mega")}</option>
                <option value="compact">{t("structure.shell.compact")}</option>
              </SelectInput>
            </Field>
            {mega && (
              <Field label={t("structure.shell.columns")}>
                <SelectInput
                  value={metadata.columns ?? 2}
                  onChange={(event) => configure({ columns: Number(event.target.value) })}
                >
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </SelectInput>
              </Field>
            )}
            <LocalizedField
              id={`header-${item.id}-badge`}
              label={t("structure.shell.badge")}
              language={language}
              onLanguageChange={setLanguage}
              value={metadata.badge ?? { ar: "", en: "" }}
              onChange={(lang, text) =>
                configure({ badge: { ar: "", en: "", ...metadata.badge, [lang]: text } })
              }
            />
            {hasPermission(staff, "media.read") &&
              (["iconMediaId", "featuredMediaId"] as const).map((key) =>
                key === "featuredMediaId" && !mega ? null : key === "iconMediaId" &&
                  inheritedIcon ? (
                  <small className="muted" key={key}>
                    {t("structure.shell.featureIcon")}
                  </small>
                ) : (
                  <MediaPicker
                    key={key}
                    label={t(
                      key === "iconMediaId" ? "structure.shell.icon" : "structure.shell.photo"
                    )}
                    value={metadata[key] ?? ""}
                    allowedCategories={["IMAGE", "ICON", "LOGO"]}
                    onSelectMedia={onMedia}
                    onChange={(id) => configure({ [key]: id || undefined })}
                  />
                )
              )}
          </div>
        </details>
      </fieldset>
    </div>
  );
}
