import {
  blockButtonSlots,
  blockButtonStyles,
  blockMetadata,
  defaultBlockButtonStyle,
  type BlockButtonStyle
} from "@taskedin/shared-types-validation";
import { ArrowRight, ArrowUpRight, Check, Layers, RotateCcw, Search } from "lucide-react";
import { useState } from "react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { arMessages, enMessages } from "../../i18n/messages/catalog";
import { TextInput } from "../ui";
import styles from "./button-style-gallery.module.css";
import preview from "./button-style-preview.module.css";

const groups = ["header", "home", "classic"] as const;

// A shared design may be known by the name of any of its source sections.
const sources = new Map<BlockButtonStyle, string[]>();
for (const [key, metadata] of Object.entries(blockMetadata)) {
  const [family, renderer, preset] = key.split(".");
  if (family !== "home" || !renderer || !preset) continue;
  for (const slot of blockButtonSlots) {
    const style = defaultBlockButtonStyle(renderer, preset, slot);
    if (!style) continue;
    const labels = sources.get(style) ?? [];
    labels.push(metadata.nameEn, metadata.nameAr, metadata.previousEn, metadata.previousAr);
    sources.set(style, labels);
  }
}

function normalize(value: string) {
  return value.toLowerCase().replace(/[\s·\u0640\p{M}-]+/gu, "");
}

const choices = blockButtonStyles.map((style) => {
  const group = style.startsWith("header") ? "header" : sources.has(style) ? "home" : "classic";
  const name = `widgets.buttons.${style}` as const;
  const title = `widgets.buttons.${group}` as const;
  return {
    style,
    group,
    name,
    search: [
      style,
      enMessages[name],
      arMessages[name],
      enMessages[title],
      arMessages[title],
      ...(sources.get(style) ?? [])
    ]
      .map(normalize)
      .join(" ")
  };
});

export function ButtonStylePreview({
  style,
  large = false
}: Readonly<{ style?: BlockButtonStyle; large?: boolean }>) {
  const { t } = useOptionalAdminI18n();
  return (
    <span
      aria-hidden
      className={large ? `${preview.preview} ${preview.large}` : preview.preview}
      data-style={style}
    >
      {style ? (
        <span>
          {t("widgets.buttons.sample")}
          {style === "wheelAction" ? <ArrowUpRight size={15} /> : null}
          {["slideArrow", "articleLink", "orbitArrow", "accentLink"].includes(style) ? (
            <ArrowRight size={15} />
          ) : null}
        </span>
      ) : (
        <Layers size={18} />
      )}
    </span>
  );
}

export function ButtonStyleGallery({
  origin,
  inherited,
  selected,
  onSelect
}: Readonly<{
  origin: string;
  inherited?: BlockButtonStyle;
  selected?: BlockButtonStyle;
  onSelect: (style: BlockButtonStyle | "") => void;
}>) {
  const { t } = useOptionalAdminI18n();
  const [search, setSearch] = useState("");
  const current = selected ?? inherited;
  const query = normalize(search);
  const matches = choices.filter((entry) => entry.search.includes(query));
  return (
    <div className={styles.gallery}>
      <div className={styles.search}>
        <Search size={17} aria-hidden />
        <TextInput
          type="search"
          data-dialog-autofocus=""
          aria-label={t("widgets.buttons.search")}
          placeholder={t("widgets.buttons.search")}
          value={search}
          onChange={(event) => setSearch(event.currentTarget.value)}
        />
      </div>
      <button type="button" className={styles.reset} onClick={() => onSelect("")}>
        <RotateCcw size={15} aria-hidden />
        {origin}
      </button>
      {groups.map((group) => {
        const entries = matches.filter((entry) => entry.group === group);
        if (!entries.length) return null;
        return (
          <div key={group} className={styles.group}>
            <h3>{t(`widgets.buttons.${group}`)}</h3>
            <div className={styles.options}>
              {entries.map(({ style, name }) => (
                <button
                  type="button"
                  value={style}
                  key={style}
                  className={styles.choice}
                  aria-pressed={current === style}
                  onClick={() => onSelect(style === inherited ? "" : style)}
                >
                  <ButtonStylePreview style={style} large />
                  <span>
                    {t(name)}
                    {inherited === style ? <small>{t("widgets.buttons.auto")}</small> : null}
                    {current === style ? <Check aria-hidden size={15} /> : null}
                  </span>
                </button>
              ))}
            </div>
          </div>
        );
      })}
      {!matches.length ? <p role="status">{t("widgets.buttons.empty")}</p> : null}
    </div>
  );
}
