"use client";

import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  ChevronLeft,
  Layers3,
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
  moveSiblingOrder,
  replaceNavigationDestination
} from "../structure-state";
import type { useStructureData } from "../use-structure-data";
import { replaceItem, type HeaderDraft } from "./header-state";
import styles from "./header-controls.module.css";

interface Props {
  data: ReturnType<typeof useStructureData>;
  draft: HeaderDraft;
  language: "ar" | "en";
  setLanguage: (language: "ar" | "en") => void;
  canEdit: boolean;
  canBrand: boolean;
  busy: boolean;
  update: (draft: HeaderDraft) => void;
  selected: string | null;
  setSelected: (id: string | null) => void;
  panel: "items" | "settings";
  setPanel: (name: "items" | "settings") => void;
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
        <button type="button" aria-pressed={panel === "items"} onClick={() => setPanel("items")}>
          <Menu size={16} aria-hidden />
          {t("structure.shell.items")}
        </button>
        <button
          type="button"
          aria-pressed={panel === "settings"}
          onClick={() => setPanel("settings")}
        >
          <SlidersHorizontal size={16} aria-hidden />
          {t("structure.shell.headerSettings")}
        </button>
      </div>
      {panel === "items" ? (
        item ? (
          <ItemEditor {...props} key={item.id} item={item} />
        ) : (
          <MenuList {...props} />
        )
      ) : header ? (
        <fieldset className={styles.stack} disabled={busy || !canBrand}>
          {!canBrand && <small>{t("structure.shell.brandingAccess")}</small>}
          <div className={styles.group}>
            {(["bannerText", "mobileMenuLabel"] as const).map((key) => (
              <LocalizedField
                key={key}
                label={t(
                  key === "bannerText" ? "structure.shell.banner" : "structure.shell.mobile"
                )}
                hint={key === "bannerText" ? t("structure.shell.hidden") : undefined}
                kind={key === "bannerText" ? "textarea" : undefined}
                rows={3}
                language={language}
                onLanguageChange={setLanguage}
                value={header[key] ?? { ar: "", en: "" }}
                onChange={(lang, text) =>
                  update({
                    ...draft,
                    header: { ...header, [key]: { ar: "", en: "", ...header[key], [lang]: text } }
                  })
                }
              />
            ))}
          </div>
          <HeaderActionsEditor
            actions={header.actions}
            options={data.options}
            onChange={(actions) => update({ ...draft, header: { ...header, actions } })}
          />
        </fieldset>
      ) : (
        <p className="muted">{t("structure.shell.brandingAccess")}</p>
      )}
      {!canEdit && canBrand && panel === "items" && <small>{t("structure.readOnly")}</small>}
    </div>
  );
}

function MenuList({ draft, language, setSelected, canEdit, update, busy }: Readonly<Props>) {
  const { t, direction } = useAdminI18n();
  const Arrow = direction === "rtl" ? ChevronLeft : ChevronRight;
  const { navigation } = draft;
  return (
    <div className={styles.list}>
      <small className="muted">
        {t(navigation.length ? "structure.shell.hint" : "structure.shell.missing")}
      </small>
      {navigationTreeRows(navigation).map(({ item, depth }) => {
        const name = language === "ar" ? item.labelAr : item.labelEn;
        const mega = item.metadata?.presentation === "megaMenu";
        return (
          <div
            key={item.id}
            className={styles.row}
            style={{ marginInlineStart: Math.min(3, depth) * 14 }}
          >
            <button className={styles.link} type="button" onClick={() => setSelected(item.id)}>
              {mega && <Layers3 size={16} aria-label={t("structure.shell.mega")} />}
              <bdi>{name || t("structure.required")}</bdi>
              <Arrow size={15} aria-hidden />
            </button>
            {canEdit &&
              ([-1, 1] as const).map((step) => {
                const move = moveSiblingOrder(navigation, item.id, step);
                const label = t(step === -1 ? "structure.moveUp" : "structure.moveDown", { name });
                const Icon = step === -1 ? ArrowUp : ArrowDown;
                return (
                  <button
                    type="button"
                    aria-label={label}
                    title={label}
                    key={step}
                    disabled={busy || !move}
                    onClick={() =>
                      move &&
                      update({
                        ...draft,
                        navigation: navigation.map((row) => ({
                          ...row,
                          ordering: move.find((r) => r.id === row.id)?.ordering ?? row.ordering
                        }))
                      })
                    }
                  >
                    <Icon size={15} aria-hidden />
                  </button>
                );
              })}
          </div>
        );
      })}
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
      <Button type="button" variant="secondary" onClick={() => setSelected(null)}>
        <Back size={17} aria-hidden />
        {t("structure.shell.back")}
      </Button>
      <fieldset className={styles.stack} disabled={!canEdit || busy}>
        <div className={styles.group}>
          <LocalizedField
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
              key === "featuredMediaId" && !mega ? null : key === "iconMediaId" && inheritedIcon ? (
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
      </fieldset>
    </div>
  );
}
