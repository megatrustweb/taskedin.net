"use client";

import { featureDirectoryFields, listBannerIcons } from "@taskedin/shared-types-validation";
import {
  AlignLeft,
  ImageIcon,
  Tag,
  Shapes,
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  CircleUserRound,
  CircleCheck,
  MessageSquareText,
  Hash,
  MousePointer2,
  ListOrdered,
  MousePointerClick,
  Star,
  Heading,
  UserRound
} from "lucide-react";
import { useId } from "react";
import type { WidgetEditorValue } from "../../features/page-builder/section-editors/registry";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import styles from "./card-display-editor.module.css";

const groups = {
  featuresIndexGrid: featureDirectoryFields,
  deviceHero: ["showBenefits", "showTrustpilot", "showEvidence"],
  useCasesSlider: ["showCardNumber", "showCardDescription", "showCardButton", "showCounter"],
  testimonialCarousel: [
    "showQuoteTitle",
    "showQuoteDescription",
    "showName",
    "showRole",
    "showRating",
    "showAvatar"
  ],
  listBanner: ["showListIcons", "showNote", "showPrimaryButton", "showSecondaryButton"]
} as const;

const icons = {
  showCardTitle: Heading,
  showCardImage: ImageIcon,
  showCardIcon: Shapes,
  showCardCategory: Tag,
  showEvidence: BriefcaseBusiness,
  showTrustpilot: Star,
  showBenefits: CircleCheck,
  showCardNumber: Hash,
  showCardDescription: AlignLeft,
  showCardButton: MousePointerClick,
  showCounter: ListOrdered,
  showRating: Star,
  showQuoteTitle: Heading,
  showQuoteDescription: AlignLeft,
  showName: UserRound,
  showAvatar: CircleUserRound,
  showRole: BriefcaseBusiness,
  showListIcons: CircleCheck,
  showNote: MessageSquareText,
  showPrimaryButton: MousePointerClick,
  showSecondaryButton: MousePointer2
};

export function CardDisplayEditor({
  group,
  value,
  onChange
}: Readonly<{
  group: keyof typeof groups;
  value: WidgetEditorValue;
  onChange: (next: WidgetEditorValue) => void;
}>) {
  const { t, direction } = useOptionalAdminI18n();
  const iconGroup = useId();
  const listIcons = {
    check: CircleCheck,
    star: Star,
    arrow: direction === "rtl" ? ArrowLeft : ArrowRight
  };
  const title = t(`widgets.display.${group}`);
  return (
    <section className={styles.panel} aria-label={title}>
      <strong>{title}</strong>
      <p className="muted">{t("widgets.display.hint")}</p>
      <div className={styles.options}>
        {groups[group].map((key) => {
          const Icon = icons[key];
          return (
            <label key={key}>
              <Icon aria-hidden size={16} />
              <span>{t(`widgets.display.${key}`)}</span>
              <input
                id={group === "featuresIndexGrid" ? "widget-" + key : undefined}
                name={key}
                type="checkbox"
                checked={
                  key === "showTrustpilot" || key === "showEvidence"
                    ? value.config[key] === true
                    : value.config[key] !== false
                }
                onChange={(event) =>
                  onChange({ ...value, config: { ...value.config, [key]: event.target.checked } })
                }
              />
            </label>
          );
        })}
      </div>
      {group === "listBanner" ? (
        <fieldset className={styles.listIcons} disabled={value.config.showListIcons === false}>
          <legend>{t("widgets.display.listIcon")}</legend>
          <div className={styles.options}>
            {listBannerIcons.map((icon) => {
              const Icon = listIcons[icon];
              return (
                <label key={icon}>
                  <Icon aria-hidden size={16} />
                  <span>{t(`widgets.display.icon.${icon}`)}</span>
                  <input
                    type="radio"
                    name={iconGroup}
                    value={icon}
                    checked={(value.config.listIcon ?? "check") === icon}
                    onChange={() =>
                      onChange({ ...value, config: { ...value.config, listIcon: icon } })
                    }
                  />
                </label>
              );
            })}
          </div>
        </fieldset>
      ) : null}
    </section>
  );
}
