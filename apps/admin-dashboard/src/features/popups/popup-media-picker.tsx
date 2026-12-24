import { Link2 } from "lucide-react";
import { useRef, useState } from "react";
import { MediaPicker } from "../../components/media/media-picker";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import type { MediaFile } from "../../lib/types";
import styles from "../page-builder/composition-editor/localized-image-control.module.css";
import type { PopupFormState } from "./popup-editor-state";

type Language = "ar" | "en";

export function PopupMediaPicker({
  benefitId,
  value,
  language,
  onLanguageChange,
  onChange
}: Readonly<{
  benefitId?: string;
  language: Language;
  value: PopupFormState;
  onLanguageChange: (code: Language) => void;
  onChange: (next: PopupFormState) => void;
}>) {
  const { t } = useOptionalAdminI18n();
  const [split, setSplit] = useState(false);
  const pending = useRef<MediaFile | null>(null);
  const selected = useRef(new Map<string, MediaFile>());
  const prefix = benefitId ? "popup-benefit-" + benefitId : "popup";
  const local = split || !!value.mediaIdAr || !!value.mediaIdEn;
  const field = !local ? "sharedMediaId" : language === "ar" ? "mediaIdAr" : "mediaIdEn";
  const current = value[field];
  const share = () => {
    const id = current || value.sharedMediaId || value.mediaIdAr || value.mediaIdEn;
    setSplit(false);
    if (!local) return;
    const media = selected.current.get(id);
    const imageAlt = { ...value.imageAlt };
    if (media) {
      if ((value.mediaIdEn || value.sharedMediaId) !== id) imageAlt.en = media.altTextEn ?? "";
      if ((value.mediaIdAr || value.sharedMediaId) !== id) imageAlt.ar = media.altTextAr ?? "";
    }
    onChange({ ...value, sharedMediaId: id, mediaIdAr: "", mediaIdEn: "", imageAlt });
  };
  const label = t(
    !local
      ? "popups.form.imageShared"
      : language === "ar"
        ? "popups.form.imageArabic"
        : "popups.form.imageEnglish"
  );
  return (
    <div className="stack">
      <MediaPicker
        key={field}
        allowedCategories={["IMAGE", "OG_IMAGE"]}
        recommendedSize={benefitId ? "96 × 96" : undefined}
        label={benefitId ? t("common.benefitMedia") : label}
        value={current}
        controls={
          <div className={styles.controls} role="group" aria-label={t("popups.form.media")}>
            <button
              type="button"
              id={prefix + "-shared-media"}
              aria-pressed={!local}
              title={t("widgets.image.useForBoth")}
              onClick={share}
            >
              <Link2 aria-hidden size={14} />
              {t("widgets.image.shared")}
            </button>
            {(["en", "ar"] as const).map((code) => (
              <button
                key={code}
                id={prefix + "-media-" + code}
                type="button"
                aria-label={t(code === "en" ? "widgets.image.english" : "widgets.image.arabic")}
                aria-pressed={local && language === code}
                onClick={() => {
                  setSplit(true);
                  onLanguageChange(code);
                }}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
        }
        onSelectMedia={(item) => {
          pending.current = item;
        }}
        onChange={(id) => {
          const media = pending.current;
          pending.current = null;
          const imageAlt = { ...value.imageAlt };
          if (media && id === media.id) {
            selected.current.set(id, media);
            if (!local || language === "ar") imageAlt.ar = media.altTextAr || "";
            if (!local || language === "en") imageAlt.en = media.altTextEn || "";
          }
          onChange({ ...value, [field]: id, imageAlt });
        }}
      />
      {local && !current && value.sharedMediaId && <small>{t("widgets.image.fallback")}</small>}
    </div>
  );
}
