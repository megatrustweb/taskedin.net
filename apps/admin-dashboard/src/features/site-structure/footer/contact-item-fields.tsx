"use client";

import { useState } from "react";
import { MediaPicker } from "../../../components/media/media-picker";
import { Field, TextInput } from "../../../components/ui";
import { BlockIconPicker } from "../../../components/widgets/block-icon-picker";
import { useAdminI18n } from "../../../i18n/admin-i18n-provider";
import type { JsonObject } from "../../../lib/types";
import type { FooterEditorContext } from "./footer-controls";
import { FooterDestination } from "./footer-destination";
import styles from "./floating-contact-editor.module.css";

export function ContactItemFields({
  context,
  row,
  position,
  original,
  onChange
}: Readonly<{
  context: FooterEditorContext;
  row: JsonObject;
  position: number;
  original?: { name: string; key?: string };
  onChange: (next: JsonObject) => void;
}>) {
  const { t } = useAdminI18n();
  const [choosingMedia, setChoosingMedia] = useState(false);
  const mode = choosingMedia || row.iconMediaId ? "media" : row.iconKey ? "gallery" : "auto";
  function changeSource(inherit: boolean) {
    const updated = { ...row };
    for (const key of ["url", "externalLinkKey", "navigationItemId", "openInNewTab", "useDefault"])
      delete updated[key];
    if (inherit) updated.useDefault = true;
    else if (original?.key) updated.externalLinkKey = original.key;
    else updated.url = "";
    onChange(updated);
  }
  function icon(key?: string, media?: string) {
    const updated = { ...row };
    delete updated.iconKey;
    delete updated.iconMediaId;
    if (key) updated.iconKey = key;
    if (media) updated.iconMediaId = media;
    setChoosingMedia(false);
    onChange(updated);
  }
  return (
    <div className={styles.fields}>
      <Field label={t("structure.dock.tooltip")}>
        <TextInput
          value={String(row.label ?? "")}
          dir="auto"
          placeholder={original?.name}
          maxLength={72}
          required={row.url !== undefined}
          onChange={(e) => onChange({ ...row, label: e.target.value })}
        />
      </Field>
      {original && (
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={row.useDefault === true}
            onChange={(e) => changeSource(e.target.checked)}
          />
          {t("structure.dock.inherit", { name: original.name })}
        </label>
      )}
      {!row.useDefault && (
        <FooterDestination
          context={context}
          row={row}
          path={["floatingContact", "items", position]}
        />
      )}
      <div className={styles.sources} role="group" aria-label={t("structure.icon")}>
        <button type="button" aria-pressed={mode === "auto"} onClick={() => icon()}>
          {t("structure.dock.auto")}
        </button>
        <button
          type="button"
          aria-pressed={mode === "gallery"}
          onClick={() => icon(String(row.iconKey || "messages"))}
        >
          {t("structure.dock.gallery")}
        </button>
        {context.canReadMedia && (
          <button
            type="button"
            aria-pressed={mode === "media"}
            onClick={() => setChoosingMedia(true)}
          >
            {t("structure.dock.media")}
          </button>
        )}
      </div>
      {mode === "gallery" && (
        <BlockIconPicker
          label={t("structure.dock.gallery")}
          value={String(row.iconKey)}
          onChange={(key) => icon(key)}
        />
      )}
      {context.canReadMedia && mode === "media" && (
        <MediaPicker
          label={t("structure.icon")}
          onSelectMedia={context.onSelectMedia}
          value={String(row.iconMediaId ?? "")}
          allowedCategories={["IMAGE", "ICON", "LOGO"]}
          onChange={(id) => icon(undefined, id)}
        />
      )}
    </div>
  );
}
