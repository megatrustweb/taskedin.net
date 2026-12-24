"use client";

import { ImagePlus, X } from "lucide-react";
import { useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { mediaCategories, resolveMediaUrl, type MediaCategory } from "../../lib/media-picker";
import type { MediaFile } from "../../lib/types";
import { useAuth } from "../../lib/auth-context";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { BidiIsolate } from "../bidi-isolate";
import { Button } from "../ui";
import { TableIconButton } from "../data-table/admin-data-table";
import { MediaLibraryDialog } from "./media-library-dialog";
import { SectionImages } from "../../features/page-builder/composition-editor/localized-image-control";
import { selectedText } from "../../features/page-builder/composition-editor/section-media-text";
import { SectionMediaFields } from "./section-media-fields";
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
  controls,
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
  controls?: ReactNode;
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
  const section = useContext(SectionImages);
  const [loadedItems, setSelectedItems] = useState<MediaFile[]>([]);
  // A locale change or an Undo can switch the requested file before the library
  // resolves. Never allow actions on the previous language's thumbnail.
  const selectedItems = useMemo(
    () => (multiple ? loadedItems : loadedItems.filter((item) => item.id === value)),
    [loadedItems, multiple, value]
  );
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
    else if (section && items[0])
      section.select(selectedText(items[0]), () => onChange?.(items[0].id));
    else onChange?.(items[0]?.id ?? "");
  }

  return (
    <div className="field media-picker-field">
      {controls ? (
        <div className="media-picker-heading">
          <label>{label}</label>
          {controls}
        </div>
      ) : (
        <label>{label}</label>
      )}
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
      {section && !multiple && selectedItems[0] && <SectionMediaFields file={selectedItems[0]} />}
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
