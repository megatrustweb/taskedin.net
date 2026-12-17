"use client";

import type { PopupLeadFormLabels, PublicPopupCampaign } from "@taskedin/shared-types-validation";
import { sanitizePublicCtaInternalUrl } from "@taskedin/shared-types-validation/public-url-sanitizers";
import { X } from "lucide-react";
import {
  lazy,
  Suspense,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent
} from "react";

import type { SupportedLanguage } from "../../lib/types";
import { acquireOverlayLock } from "../shell/overlay-lock";
import { TrackedLink } from "../tracked-link";
import { FormattedManagedText } from "../ui/formatted-managed-text";
import { ChecklistMark } from "../ui/checklist-mark";
import { ManagedText } from "../ui/managed-text";
import { loadedPopupForm, preloadPopupForm } from "./popup-form-loader";
import { popupImagePresentation, popupMediaSizes } from "./popup-media";

// The editor can open directly without going through the public scheduler.
const PreviewForm = lazy(async () => {
  try {
    return { default: await preloadPopupForm() };
  } catch {
    return {
      default: ({ labels }: { labels: PopupLeadFormLabels }) => (
        <p role="alert">{labels.errorTitle}</p>
      )
    };
  }
});

let activeDialogLocks = 0;
let savedShellAriaHidden: string | null = null;
let savedShellInert = false;
let lockedShell: HTMLElement | null = null;

function lockBackground() {
  activeDialogLocks += 1;
  if (activeDialogLocks > 1) return;
  lockedShell = document.querySelector<HTMLElement>(".site-shell");
  if (lockedShell) {
    savedShellAriaHidden = lockedShell.getAttribute("aria-hidden");
    savedShellInert = lockedShell.inert;
    lockedShell.setAttribute("aria-hidden", "true");
    lockedShell.inert = true;
  }
}

function unlockBackground(): boolean {
  activeDialogLocks = Math.max(0, activeDialogLocks - 1);
  if (activeDialogLocks > 0) return false;
  if (lockedShell) {
    lockedShell.inert = savedShellInert;
    if (savedShellAriaHidden === null) lockedShell.removeAttribute("aria-hidden");
    else lockedShell.setAttribute("aria-hidden", savedShellAriaHidden);
  }
  lockedShell = null;
  savedShellAriaHidden = null;
  savedShellInert = false;
  return true;
}

function focusableElements(container: HTMLElement) {
  return Array.from(
    container.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )
  ).filter((element) => !element.hasAttribute("hidden"));
}

function campaignDomId(campaignId: string) {
  return campaignId.replace(/[^a-zA-Z0-9_-]/g, "-");
}

export function PopupDialog({
  campaign,
  language,
  onClose,
  onCta,
  pageId,
  persistent,
  preview = false,
  setPersistent
}: Readonly<{
  campaign: PublicPopupCampaign;
  language: SupportedLanguage;
  onClose: () => void;
  onCta: () => void;
  pageId?: string;
  persistent: boolean;
  preview?: boolean;
  setPersistent: (persistent: boolean) => void;
}>) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const lockRef = useRef<ReturnType<typeof acquireOverlayLock> | null>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const [showMedia, setShowMedia] = useState(true);
  const [PopupLeadForm] = useState(() => loadedPopupForm() ?? PreviewForm);
  const domId = campaignDomId(campaign.id);
  const titleId = `popup-${domId}-title`;
  const descriptionId = `popup-${domId}-description`;
  const direction = language === "ar" ? "rtl" : "ltr";
  const offer = campaign.kind === "OFFER" ? campaign : null;
  const popupImage = popupImagePresentation(campaign.media);

  useEffect(() => setShowMedia(true), [campaign.media.url]);

  useEffect(() => {
    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const lock = acquireOverlayLock();
    lockRef.current = lock;
    // A preview may mount while its parent editor owns keyboard focus.
    if (!preview || document.hasFocus()) closeRef.current?.focus({ preventScroll: true });
    lockBackground();
    return () => {
      const restore = lock.isTopmost();
      lock.release();
      lockRef.current = null;
      if (unlockBackground() && restore && (!preview || document.hasFocus())) {
        previouslyFocused?.focus({ preventScroll: true });
      }
    };
  }, [preview]);

  useEffect(() => {
    const closeOnEscape = (event: globalThis.KeyboardEvent) => {
      if (lockRef.current?.consumeEscape(event)) onClose();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  function handleKeyDown(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Tab" || !dialogRef.current || !lockRef.current?.isTopmost()) return;
    const focusable = focusableElements(dialogRef.current);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }

  function handleBackdrop(event: PointerEvent<HTMLDivElement>) {
    if (event.currentTarget === event.target) onClose();
  }

  const cta = offer?.cta ? (
    preview ? (
      <a
        className="promotional-popup__cta"
        href={offer.cta.href}
        onClick={onCta}
        rel={offer.cta.openInNewTab ? "noreferrer" : undefined}
        target={offer.cta.openInNewTab ? "_blank" : undefined}
      >
        {offer.content.ctaLabel}
      </a>
    ) : (
      <TrackedLink
        className="promotional-popup__cta"
        eventName="popup_cta_click"
        eventParams={{ action: "cta", campaignId: campaign.id }}
        href={offer.cta.href}
        navigation={sanitizePublicCtaInternalUrl(offer.cta.href) ? "internal" : "external"}
        onClick={onCta}
        prefetch={false}
        rel={offer.cta.openInNewTab ? "noreferrer" : undefined}
        target={offer.cta.openInNewTab ? "_blank" : undefined}
      >
        {offer.content.ctaLabel}
      </TrackedLink>
    )
  ) : null;

  return (
    <div
      className="promotional-popup__backdrop"
      data-page-scroll-native
      onPointerDown={handleBackdrop}
    >
      <section
        aria-describedby={campaign.content.description ? descriptionId : undefined}
        aria-labelledby={titleId}
        aria-modal="true"
        className={`promotional-popup__dialog promotional-popup__dialog--${campaign.kind === "OFFER" ? "offer" : "contact"}${showMedia ? "" : " promotional-popup__dialog--content-only"}`}
        dir={direction}
        onKeyDown={handleKeyDown}
        ref={dialogRef}
        role="dialog"
      >
        <button
          aria-label={campaign.content.closeLabel}
          className="promotional-popup__close"
          onClick={onClose}
          ref={closeRef}
          title={campaign.content.closeLabel}
          type="button"
        >
          <X aria-hidden="true" size={25} strokeWidth={2.2} />
        </button>
        {showMedia ? (
          <div className="promotional-popup__media">
            <picture>
              {popupImage.sources.map((source) => (
                <source
                  key={source.mimeType}
                  sizes={popupMediaSizes}
                  srcSet={source.srcSet}
                  type={source.mimeType}
                />
              ))}
              <img
                alt={campaign.media.altText}
                decoding="async"
                height={campaign.media.height}
                onError={() => setShowMedia(false)}
                sizes={popupImage.fallback.sizes}
                src={popupImage.fallback.src}
                srcSet={popupImage.fallback.srcSet}
                width={campaign.media.width}
              />
            </picture>
          </div>
        ) : null}
        <div className="promotional-popup__content">
          <div className="promotional-popup__copy">
            <h2 id={titleId}>
              <ManagedText intensity={0} sectionMotion="none" text={campaign.content.headline} />
            </h2>
            {campaign.content.description ? (
              <div className="promotional-popup__description" id={descriptionId}>
                <FormattedManagedText
                  intensity={0}
                  sectionMotion="none"
                  text={campaign.content.description}
                />
              </div>
            ) : null}
            {offer?.content.benefits.length ? (
              <ul className="promotional-popup__benefits">
                {offer.content.benefits.map((benefit) => (
                  <li key={benefit.id}>
                    <ChecklistMark size={26} />
                    <FormattedManagedText intensity={0} sectionMotion="none" text={benefit.text} />
                  </li>
                ))}
              </ul>
            ) : null}
            {campaign.kind === "CONTACT_FORM" ? (
              <div className="promotional-popup__contact-form">
                <Suspense fallback={null}>
                  <PopupLeadForm
                    context={
                      preview
                        ? { mode: "preview" }
                        : {
                            mode: "live",
                            campaignId: campaign.id,
                            campaignPublicRevision: campaign.publicRevision,
                            pageId: requirePageId(pageId),
                            language
                          }
                    }
                    idPrefix={`popup-lead-${domId}`}
                    labels={campaign.content.formLabels}
                  />
                </Suspense>
              </div>
            ) : null}
          </div>
          <div className="promotional-popup__actions">
            {cta}
            <label className="promotional-popup__dismiss-choice">
              <input
                checked={persistent}
                onChange={(event) => setPersistent(event.target.checked)}
                type="checkbox"
              />
              <span>{campaign.content.dismissLabel}</span>
            </label>
          </div>
        </div>
      </section>
    </div>
  );
}

function requirePageId(pageId: string | undefined): string {
  if (!pageId) throw new Error("A live popup lead form requires Page context.");
  return pageId;
}
