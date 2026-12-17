"use client";

import type { PublicPopupCampaign } from "@taskedin/shared-types-validation";
import {
  useEffect,
  useEffectEvent,
  useState,
  useSyncExternalStore,
  type CSSProperties
} from "react";

import type { SupportedLanguage } from "../../lib/types";
import { browserPopupStorage, cleanupPopupDismissals, isPopupDismissed } from "./popup-dismissal";
import { preloadPopupForm } from "./popup-form-loader";
import { preloadPopupImage } from "./popup-media";
import { installPopupSchedule, whenPopupClear } from "./popup-page-events";
import { createPopupSchedule, currentPopup } from "./popup-schedule";

const subscribe = () => () => {};

async function prepare(campaign: PublicPopupCampaign) {
  const [dialog] = await Promise.all([
    import("./promotional-popup.client"),
    campaign.kind === "CONTACT_FORM" ? preloadPopupForm() : undefined
  ]);
  return dialog.PromotionalPopup;
}

function scheduleCleanup(callback: () => void) {
  if (typeof window.requestIdleCallback === "function") {
    const id = window.requestIdleCallback(callback);
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(callback, 1000);
  return () => clearTimeout(id);
}

export function LivePromotionalPopup({
  campaigns,
  language,
  pageId,
  themeStyle
}: Readonly<{
  campaigns: readonly PublicPopupCampaign[];
  language: SupportedLanguage;
  pageId: string;
  themeStyle?: CSSProperties;
}>) {
  // Only hydration uses the original document load timestamp. A subsequent
  // client navigation starts its own delay when the keyed page mounts.
  const hydrating = useSyncExternalStore(
    subscribe,
    () => false,
    () => true
  );
  const [visit] = useState({ campaigns, hydrating });
  const [active, setActive] = useState<{
    id: string;
    publicRevision: number;
    Popup: Awaited<ReturnType<typeof prepare>>;
  }>();
  const warmImage = useEffectEvent((candidate: PublicPopupCampaign) => {
    const latest = currentPopup(campaigns, candidate);
    if (latest) preloadPopupImage(latest.media);
  });

  useEffect(() => {
    const storage = browserPopupStorage();
    const cleanup = scheduleCleanup(() => cleanupPopupDismissals(visit.campaigns, storage));
    const schedule = createPopupSchedule({
      campaigns: visit.campaigns,
      isSuppressed: (campaign) => isPopupDismissed(campaign.id, campaign.publicRevision, storage),
      prepare: (campaign) => {
        warmImage(campaign);
        return prepare(campaign);
      },
      show: ({ id, publicRevision }, Popup) => setActive({ id, publicRevision, Popup }),
      whenClear: whenPopupClear
    });
    const uninstall = installPopupSchedule(schedule, visit.hydrating);
    return () => {
      uninstall();
      cleanup();
    };
  }, [visit]);

  if (!active) return null;
  const campaign = currentPopup(campaigns, active);
  if (!campaign) return null;
  const { Popup } = active;

  return (
    <Popup
      campaign={campaign}
      key={`${campaign.id}:${campaign.publicRevision}`}
      language={language}
      pageId={pageId}
      themeStyle={themeStyle}
    />
  );
}
