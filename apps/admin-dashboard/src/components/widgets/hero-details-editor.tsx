"use client";

import {
  deviceHeroOrder,
  type DeviceHeroGroup
} from "@taskedin/shared-types-validation/public-widget-presentation-values";
import { InlineBenefitsEditor } from "./inline-benefits-editor";
import { TrustpilotEditor } from "./trustpilot-editor";
import { CompositionImagePicker } from "../../features/page-builder/composition-editor/composition-image-picker";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/types";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { LocalizedField } from "../localized-field";
import { SearchableSelect } from "../searchable-select";
import {
  createEmptyAboutCollectionItem,
  readAboutCollection,
  writeAboutCollection
} from "./about-widget-editor-state";
import { draftText } from "./item-draft-values";
import { SortableItemCards } from "./sortable-item-cards";

const schema = {
  key: "evidenceLogos",
  localizedFields: [],
  sharedFields: ["mediaId", "fillCircle"]
} as const;

type Props = Readonly<{ value: WidgetEditorValue; onChange: (next: WidgetEditorValue) => void }>;

export function HeroNoteEditor({ value, onChange }: Props) {
  const { t } = useOptionalAdminI18n();
  return (
    <LocalizedField
      id="widget-heroNote"
      label={t("widgets.display.heroNote")}
      maxLength={240}
      value={{ en: draftText(value.contentEn.heroNote), ar: draftText(value.contentAr.heroNote) }}
      onChange={(lang, text) => {
        const field = lang === "ar" ? "contentAr" : "contentEn";
        onChange({ ...value, [field]: { ...value[field], heroNote: text } });
      }}
    />
  );
}

export function HeroDetailsEditor({ value, onChange }: Props) {
  const { t } = useOptionalAdminI18n();
  const order = deviceHeroOrder(value.config);
  const visible = {
    benefits: value.config.showBenefits !== false,
    trustpilot: value.config.showTrustpilot === true,
    evidence: value.config.showEvidence === true
  };
  const labels = {
    benefits: t("widgets.display.showBenefits"),
    trustpilot: t("widgets.trustpilot.profile"),
    evidence: t("widgets.display.showEvidence")
  };
  const groups = order.filter((id) => visible[id]).map((id) => ({ id }));
  if (!groups.length) return null;
  return (
    <SortableItemCards
      items={groups}
      labels={{
        title: t("widgets.display.groupOrder"),
        item: t("widgets.display.group")
      }}
      titleFor={({ id }) => labels[id]}
      minimum={groups.length}
      commit={(next) => {
        const config: WidgetEditorValue["config"] = {
          ...value.config,
          heroGroupOrder: reorderedGroups(
            order,
            next.map((item) => item.id)
          )
        };
        delete config.trustpilotFirst;
        onChange({ ...value, config });
      }}
    >
      {({ id }) =>
        id === "benefits" ? (
          <InlineBenefitsEditor placement="hero" value={value} onChange={onChange} />
        ) : id === "trustpilot" ? (
          <TrustpilotEditor value={value} onChange={onChange} />
        ) : (
          <HeroEvidenceEditor value={value} onChange={onChange} />
        )
      }
    </SortableItemCards>
  );
}

// A hidden group keeps its position when the other two are swapped.
export function reorderedGroups(order: DeviceHeroGroup[], visible: DeviceHeroGroup[]) {
  let index = 0;
  return order.map((id) => (visible.includes(id) ? visible[index++]! : id));
}

function HeroEvidenceEditor({ value, onChange }: Props) {
  const { t } = useOptionalAdminI18n();
  const items = readAboutCollection(value, schema);
  const updateImage = (index: number, patch: { mediaId: string } | { fillCircle: boolean }) =>
    onChange(
      writeAboutCollection(
        value,
        schema,
        items.map((row, i) => (index === i ? { ...row, shared: { ...row.shared, ...patch } } : row))
      )
    );
  return (
    <div className="stack">
      <LocalizedField
        id="widget-evidenceText"
        label={t("widgets.display.evidenceText")}
        maxLength={180}
        value={{
          en: draftText(value.contentEn.evidenceText),
          ar: draftText(value.contentAr.evidenceText)
        }}
        onChange={(lang, text) => {
          const field = lang === "ar" ? "contentAr" : "contentEn";
          onChange({ ...value, [field]: { ...value[field], evidenceText: text } });
        }}
      />
      <SearchableSelect
        id="widget-evidenceStars"
        label={t("widgets.display.evidenceStars")}
        value={String(value.config.evidenceStars ?? 0)}
        options={Array.from({ length: 6 }, (_, n) => ({
          value: String(n),
          label: n ? n + "  " + "★".repeat(n) : t("widgets.display.hideStars")
        }))}
        onChange={(next) =>
          onChange({ ...value, config: { ...value.config, evidenceStars: Number(next) } })
        }
      />
      <SortableItemCards
        items={items}
        maximum={5}
        labels={{
          title: t("widgets.display.showEvidence"),
          add: t("widgets.display.addLogo"),
          item: t("widgets.display.logo"),
          empty: t("widgets.display.logoHint"),
          description: t("widgets.common.reorderBilingual")
        }}
        commit={(next) => onChange(writeAboutCollection(value, schema, next))}
        create={() =>
          createEmptyAboutCollectionItem(
            "customer-" + (globalThis.crypto?.randomUUID?.() ?? Date.now()),
            schema
          )
        }
      >
        {(item, index) => (
          <div className="stack">
            <CompositionImagePicker
              label={t("widgets.display.logo")}
              mediaPath={["evidenceLogos", item.id, "mediaId"]}
              recommendedSize="128 × 128"
              value={draftText(item.shared.mediaId)}
              onChange={(mediaId) => updateImage(index, { mediaId })}
            />
            <label>
              <input
                type="checkbox"
                checked={item.shared.fillCircle === true}
                onChange={(event) =>
                  updateImage(index, { fillCircle: event.currentTarget.checked })
                }
              />
              {t("widgets.display.fillCircle")}
            </label>
          </div>
        )}
      </SortableItemCards>
    </div>
  );
}
