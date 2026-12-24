"use client";

import { useId, useState, useSyncExternalStore, type ReactNode } from "react";
import type { SupportedLanguage } from "../../lib/types";

const subscribe = () => () => {};
const getClientSnapshot = () => true;
const getServerSnapshot = () => false;

export function FeatureDetailTour({
  language,
  views
}: Readonly<{
  language: SupportedLanguage;
  views: readonly { id: string; label: string; panel: ReactNode }[];
}>) {
  const prefix = useId();
  const interactive = useSyncExternalStore(subscribe, getClientSnapshot, getServerSnapshot);
  const [selected, setSelected] = useState(0);
  const tabId = (index: number) => `${prefix}-tab-${index}`;
  const panelId = (index: number) => `${prefix}-panel-${index}`;

  function select(index: number) {
    if (index === selected) return;
    document.getElementById(panelId(selected))?.querySelector("video")?.pause();
    setSelected(index);
  }

  return (
    <div className="feature-detail-tour">
      {interactive ? (
        <div
          aria-label={language === "ar" ? "مشاهد جولة المنتج" : "Product tour views"}
          className="feature-detail-tour__tabs"
          role="tablist"
        >
          {views.map((view, index) => (
            <button
              aria-controls={panelId(index)}
              aria-selected={selected === index}
              id={tabId(index)}
              key={view.id}
              onClick={() => select(index)}
              onKeyDown={(event) => {
                const forward = language === "ar" ? "ArrowLeft" : "ArrowRight";
                const backward = language === "ar" ? "ArrowRight" : "ArrowLeft";
                const moves: Record<string, number> = {
                  [forward]: (index + 1) % views.length,
                  [backward]: (index + views.length - 1) % views.length,
                  Home: 0,
                  End: views.length - 1
                };
                if (!Object.hasOwn(moves, event.key)) return;
                const next = moves[event.key]!;
                event.preventDefault();
                select(next);
                document.getElementById(tabId(next))?.focus();
              }}
              role="tab"
              tabIndex={selected === index ? 0 : -1}
              type="button"
            >
              {view.label}
            </button>
          ))}
        </div>
      ) : null}
      <div className="feature-detail-tour__panels" data-enhanced={interactive}>
        {views.map((view, index) => (
          <div
            aria-labelledby={interactive ? tabId(index) : undefined}
            hidden={interactive && selected !== index}
            id={panelId(index)}
            key={view.id}
            role={interactive ? "tabpanel" : undefined}
            tabIndex={interactive ? 0 : undefined}
          >
            {view.panel}
          </div>
        ))}
      </div>
    </div>
  );
}
