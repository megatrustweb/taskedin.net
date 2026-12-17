"use client";

import { ImagePlus, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { mediaCategories, resolveMediaUrl, type MediaCategory } from "../../lib/media-picker";
import type { MediaFile } from "../../lib/types";
import { useAuth } from "../../lib/auth-context";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { BidiIsolate } from "../bidi-isolate";
import { Button } from "../ui";
import { TableIconButton } from "../data-table/admin-data-table";
import { MediaLibraryDialog } from "./media-library-dialog";
import { MediaThumbnail } from "./media-thumbnail";

export function recommendedImageSize(label: string) {
  if (/favicon|icon|رمز|أيقون|ايقون/i.test(label)) return "96 × 96";
  if (/logo|qr|شعار|باركود/i.test(label)) return "512 × 512";
  if (/open graph|social|مشاركة/i.test(label)) return "1200 × 630";
  if (/avatar|portrait|author|صورة شخصية|الكاتب/i.test(label)) return "400 × 400";
  if (/hero|background|backdrop|banner|غلاف|خلفية/i.test(label)) return "1920 × 1080";
  return "1200 × 900";
}

export function MediaPicker({
  label,
  recommendedSize,
  value,
  onChange,
  onSelectMedia,
  multiple = false,
  onChangeMany,
  values,
  allowedCategories = mediaCategories
}: Readonly<{
  label: string;
  recommendedSize?: string;
  value?: string;
  values?: readonly string[];
  multiple?: boolean;
  onChange?: (mediaId: string) => void;
  onSelectMedia?: (item: MediaFile) => void;
  onChangeMany?: (mediaIds: string[]) => void;
  allowedCategories?: readonly MediaCategory[];
}>) {
  const { locale, t } = useAdminI18n();
  const { api } = useAuth();
  const [selectedItems, setSelectedItems] = useState<MediaFile[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const requestedKey = useMemo(
    () => (multiple ? (values ?? []).join("\u0000") : (value ?? "")),
    [multiple, value, values]
  );

  useEffect(() => {
    const requestedIds = requestedKey ? requestedKey.split("\u0000") : [];
    if (!requestedIds.length) {
      setSelectedItems([]);
      return;
    }
    let active = true;
    void api
      .mediaOptions()
      .then((items) => {
        if (active) {
          const byId = new Map(items.map((item) => [item.id, item]));
          setSelectedItems(
            requestedIds
              .map((id) => byId.get(id))
              .filter((item): item is MediaFile => Boolean(item))
          );
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [api, requestedKey]);

  function applySelection(items: MediaFile[]) {
    setSelectedItems(items);
    if (multiple) onChangeMany?.(items.map((item) => item.id));
    else onChange?.(items[0]?.id ?? "");
  }

  return (
    <div className="field media-picker-field">
      <label>{label}</label>
      {allowedCategories.some((key) =>
        ["IMAGE", "OG_IMAGE", "LOGO", "ICON", "FAVICON"].includes(key)
      ) ? (
        <small className="media-size-tip">
          {t("common.mediaSize", { size: recommendedSize ?? recommendedImageSize(label) })}
        </small>
      ) : null}
      {selectedItems.map((selected) => (
        <div className="media-picker-selection" key={selected.id}>
          <MediaThumbnail item={selected} />
          <span>
            <strong>
              <BidiIsolate kind="authored">
                {(locale === "ar" ? selected.titleAr : selected.titleEn) ||
                  selected.titleEn ||
                  selected.titleAr ||
                  selected.fileName}
              </BidiIsolate>
            </strong>
            {selected.publicUrl ? (
              <a href={resolveMediaUrl(selected)} rel="noreferrer" target="_blank">
                <BidiIsolate kind="technical">{selected.fileName}</BidiIsolate>
              </a>
            ) : (
              <small>{t("media.picker.fileUnavailable")}</small>
            )}
          </span>
          <TableIconButton
            icon={<X aria-hidden="true" size={17} />}
            label={t("media.actions.removeFromField", { name: selected.fileName, field: label })}
            onClick={() => applySelection(selectedItems.filter((item) => item.id !== selected.id))}
          />
        </div>
      ))}
      <Button onClick={() => setIsOpen(true)} type="button" variant="secondary">
        <ImagePlus aria-hidden="true" size={18} />
        {selectedItems.length ? t("media.actions.replace") : t("media.actions.choose")}
      </Button>
      <MediaLibraryDialog
        allowedCategories={allowedCategories}
        initialSelectedItems={selectedItems}
        multiple={multiple}
        onClose={() => setIsOpen(false)}
        onSelect={(item) => {
          onSelectMedia?.(item);
          applySelection([item]);
        }}
        onSelectMany={applySelection}
        open={isOpen}
      />
    </div>
  );
}
