"use client";

import "../../styles/promotional-popup.css";

import type { PublicPopupCampaign } from "@taskedin/shared-types-validation";
import { RotateCcw } from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";

import type { SupportedLanguage } from "../../lib/types";
import { browserPopupStorage, dismissPopup } from "./popup-dismissal";
import { PopupDialog } from "./popup-dialog";

type PromotionalPopupProps = {
  campaign: PublicPopupCampaign;
  language: SupportedLanguage;
  themeStyle?: CSSProperties;
} & ({ preview: true; pageId?: never } | { preview?: false; pageId: string });

export function PromotionalPopup({
  campaign,
  language,
  pageId,
  preview = false,
  themeStyle
}: Readonly<PromotionalPopupProps>) {
  const [open, setOpen] = useState(true);
  const [persistent, setPersistent] = useState(false);
  const [mountKey, setMountKey] = useState(0);

  useEffect(() => {
    setPersistent(false);
    setOpen(true);
  }, [campaign.id, campaign.publicRevision, preview]);

  function dismiss() {
    if (!preview) {
      dismissPopup(campaign.id, campaign.publicRevision, persistent, browserPopupStorage());
    }
    setOpen(false);
  }

  function reopenPreview() {
    setPersistent(false);
    setMountKey((current) => current + 1);
    setOpen(true);
  }

  if (typeof document === "undefined" || (!open && !preview)) return null;

  return createPortal(
    <div
      className="promotional-popup"
      data-preview={preview ? "true" : undefined}
      dir={language === "ar" ? "rtl" : "ltr"}
      lang={language}
      style={themeStyle}
    >
      {open ? (
        <PopupDialog
          campaign={campaign}
          key={`${campaign.id}-${mountKey}`}
          language={language}
          onClose={dismiss}
          onCta={dismiss}
          pageId={pageId}
          persistent={persistent}
          preview={preview}
          setPersistent={setPersistent}
        />
      ) : (
        <div className="promotional-popup__preview-closed">
          <PopupPreviewReopenButton language={language} onClick={reopenPreview} />
        </div>
      )}
    </div>,
    document.body
  );
}

export function PopupPreviewReopenButton({
  language,
  onClick
}: Readonly<{ language: SupportedLanguage; onClick: () => void }>) {
  return (
    <button autoFocus className="promotional-popup__preview-reopen" onClick={onClick} type="button">
      <RotateCcw aria-hidden size={18} />
      {language === "ar" ? "إعادة فتح معاينة النافذة" : "Reopen popup preview"}
    </button>
  );
}
