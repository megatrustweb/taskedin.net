"use client";

import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode
} from "react";
import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";

export type SnackbarTone = "success" | "error" | "warning" | "info";
export type SnackbarInput = {
  title: string;
  message?: string;
  tone?: SnackbarTone;
  duration?: number;
};

type SnackbarRecord = Required<Pick<SnackbarInput, "title" | "tone" | "duration">> &
  Pick<SnackbarInput, "message"> & { id: number };

const SnackbarContext = createContext<{
  notify: (input: SnackbarInput) => number;
} | null>(null);

let snackbarSequence = 0;

export function SnackbarItem({
  item,
  onRemove
}: Readonly<{ item: SnackbarRecord; onRemove: (id: number) => void }>) {
  const { t } = useOptionalAdminI18n();
  const [exiting, setExiting] = useState(false);
  const [paused, setPaused] = useState(false);
  const exitingRef = useRef(false);
  const remaining = useRef(item.duration);
  const startedAt = useRef(0);
  const timer = useRef<number | null>(null);
  const exitTimer = useRef<number | null>(null);

  const beginExit = useCallback(() => {
    if (exitingRef.current) return;
    exitingRef.current = true;
    if (timer.current !== null) window.clearTimeout(timer.current);
    setExiting(true);
    exitTimer.current = window.setTimeout(() => onRemove(item.id), 260);
  }, [item.id, onRemove]);

  const startTimer = useCallback(() => {
    startedAt.current = performance.now();
    timer.current = window.setTimeout(beginExit, remaining.current);
  }, [beginExit]);

  useEffect(() => {
    startTimer();
    return () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      if (exitTimer.current !== null) window.clearTimeout(exitTimer.current);
    };
  }, [startTimer]);

  function pause() {
    if (paused || exiting) return;
    if (timer.current !== null) window.clearTimeout(timer.current);
    remaining.current = Math.max(0, remaining.current - (performance.now() - startedAt.current));
    setPaused(true);
  }

  function resume() {
    if (!paused || exiting) return;
    setPaused(false);
    startTimer();
  }

  const Icon =
    item.tone === "success"
      ? CheckCircle2
      : item.tone === "error"
        ? AlertCircle
        : item.tone === "warning"
          ? AlertTriangle
          : Info;

  return (
    <article
      className="admin-snackbar"
      data-exiting={exiting || undefined}
      data-paused={paused || undefined}
      data-tone={item.tone}
      onMouseEnter={pause}
      onMouseLeave={resume}
      style={{ "--snackbar-duration": `${item.duration}ms` } as CSSProperties}
    >
      <div className="admin-snackbar__icon">
        <Icon aria-hidden="true" size={18} strokeWidth={2.3} />
      </div>
      <div className="admin-snackbar__copy">
        <strong>{item.title}</strong>
        {item.message ? <p>{item.message}</p> : null}
      </div>
      <button
        aria-label={t("common.notification.close")}
        onClick={beginExit}
        title={undefined}
        type="button"
      >
        <X aria-hidden="true" size={17} />
      </button>
      <span aria-hidden="true" className="admin-snackbar__progress" />
    </article>
  );
}

export function SnackbarProvider({ children }: Readonly<{ children: ReactNode }>) {
  const [items, setItems] = useState<SnackbarRecord[]>([]);
  const notify = useCallback((input: SnackbarInput) => {
    const id = ++snackbarSequence;
    const next: SnackbarRecord = {
      id,
      title: input.title,
      message: input.message,
      tone: input.tone ?? "info",
      duration: Math.max(1000, input.duration ?? 5000)
    };
    setItems((current) => [...current, next].slice(-4));
    return id;
  }, []);
  const remove = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  return (
    <SnackbarContext.Provider value={{ notify }}>
      {children}
      <div aria-atomic="false" aria-live="polite" className="admin-snackbar-region">
        {items.map((item) => (
          <SnackbarItem item={item} key={item.id} onRemove={remove} />
        ))}
      </div>
    </SnackbarContext.Provider>
  );
}

export function useSnackbar() {
  const context = useContext(SnackbarContext);
  if (!context) throw new Error("useSnackbar must be used within SnackbarProvider.");
  return context;
}
