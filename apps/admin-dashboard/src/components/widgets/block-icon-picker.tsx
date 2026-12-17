"use client";

import { blockIconKeys, isBlockIconKey } from "@taskedin/shared-types-validation/block-icons";
import { ChevronDown, CloudSun, Search } from "lucide-react";
import { useState } from "react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { AdminDialog } from "../admin-dialog";
import { Button, TextInput } from "../ui";
import { arabicNames, icons } from "./block-icon-catalog";
import styles from "./block-icon-picker.module.css";

type Choice = { value: string; label: string };

const gallery = {
  en: blockIconKeys.map((value) => ({ value, label: value.replaceAll("-", " ") })),
  ar: blockIconKeys.map((value) => ({ value, label: arabicNames[value] }))
};

function glyph(value: string, marquee: boolean) {
  if (marquee && value === "cloud") return CloudSun;
  if (value === "message") return icons["message-square"];
  return isBlockIconKey(value) ? icons[value] : undefined;
}

export function BlockIconPicker({
  label,
  value,
  onChange,
  options,
  onReset,
  marquee = false
}: Readonly<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  options?: readonly Choice[];
  onReset?: () => void;
  marquee?: boolean;
}>) {
  const { t, locale } = useOptionalAdminI18n();
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const choices = options ?? gallery[locale];
  const selected = choices.find((option) => option.value === value);
  const Selected = glyph(value, marquee);
  const query = search.trim().toLowerCase().replaceAll("-", " ");
  const matches = !open
    ? []
    : !query
      ? choices
      : choices.filter((option) =>
          [
            option.label,
            option.value,
            isBlockIconKey(option.value) ? arabicNames[option.value] : ""
          ]
            .join(" ")
            .replaceAll("-", " ")
            .toLowerCase()
            .includes(query)
        );
  return (
    <div className={styles.field}>
      <span>{label}</span>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-label={[label, selected?.label, t("widgets.icons.choose")].filter(Boolean).join(" · ")}
        onClick={() => {
          setSearch("");
          setOpen(true);
        }}
      >
        {Selected ? <Selected size={19} aria-hidden /> : null}
        {selected?.label ?? t("widgets.icons.choose")}
        <ChevronDown size={15} aria-hidden />
      </button>
      <AdminDialog
        open={open}
        title={label}
        onClose={() => setOpen(false)}
        footer={
          onReset ? (
            <Button
              variant="secondary"
              type="button"
              onClick={() => {
                onReset();
                setOpen(false);
              }}
            >
              {t("widgets.icons.reset")}
            </Button>
          ) : undefined
        }
      >
        <div className={styles.search}>
          <Search size={17} aria-hidden />
          <TextInput
            type="search"
            data-dialog-autofocus=""
            aria-label={t("widgets.icons.search")}
            placeholder={t("widgets.icons.search")}
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
          />
        </div>
        <div className={styles.grid}>
          {matches.map((option) => {
            const Icon = glyph(option.value, marquee);
            return (
              <button
                type="button"
                key={option.value}
                title={option.label}
                aria-label={option.label}
                aria-pressed={option.value === value}
                onClick={() => {
                  onChange(option.value);
                  setOpen(false);
                }}
              >
                {Icon ? <Icon size={22} aria-hidden /> : option.label}
              </button>
            );
          })}
        </div>
        {!matches.length ? <p role="status">{t("widgets.icons.none")}</p> : null}
      </AdminDialog>
    </div>
  );
}
