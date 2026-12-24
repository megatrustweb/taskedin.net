"use client";

import { Redo2, Undo2 } from "lucide-react";
import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type SyntheticEvent
} from "react";
import { useOptionalAdminI18n } from "../../i18n/admin-i18n-provider";
import { captureHistoryTarget, restoreHistoryTarget, type HistoryTarget } from "./history-target";
import {
  appendHistory,
  emptyHistory,
  stepHistory,
  type HistoryAction
} from "./visual-history-state";
import styles from "./visual-history.module.css";

export type { HistoryTarget } from "./history-target";

export type HistoryOptions = {
  label?: string;
  group?: string;
  separate?: boolean;
  target?: HistoryTarget;
};

const nextFrame = () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const local =
  "[data-history-local], [role=dialog]:not([data-history-surface]), dialog, [role=alertdialog]";
type HistorySurface = { element: HTMLElement; close: () => void };
export const VisualHistoryContext = createContext<{
  controls: ReactNode;
  surface: RefObject<HistorySurface | null>;
  boundaryProps: HTMLAttributes<HTMLElement>;
} | null>(null);
const typing =
  "textarea, [contenteditable=true], input:not([type]), input:is([type=text],[type=number],[type=search],[type=url],[type=tel],[type=email],[type=range],[type=color])";

export function useVisualHistory<T>(
  ownerId: string,
  onRestore: (value: T, target: HistoryTarget) => void | Promise<void>,
  disabled = false
) {
  const { t, direction } = useOptionalAdminI18n();
  const [log, setLog] = useState(emptyHistory<T>);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);
  const lock = useRef(false);
  const root = useRef<HTMLElement | null>(null);
  const surface = useRef<HistorySurface | null>(null);
  const focus = useRef<HistoryTarget>({});
  const start = useRef<HistoryTarget | null>(null);
  const group = useRef(0);
  const active = useRef("");
  const revision = useRef(0);
  const clear = useCallback(() => {
    setLog(emptyHistory<T>());
    focus.current = {};
    start.current = null;
    active.current = "";
    revision.current++;
    setMessage("");
  }, []);
  useLayoutEffect(() => {
    clear();
    return () => {
      revision.current++;
    };
  }, [clear, ownerId]);

  const record = useCallback((before: T, after: T, options: HistoryOptions = {}) => {
    if (Object.is(before, after)) return;
    const end = options.target ?? focus.current;
    const from = options.target ?? start.current ?? end;
    const label = [options.label, end.label].filter(Boolean).join(" · ");
    const batch =
      options.separate || !active.current
        ? undefined
        : JSON.stringify([options.group, group.current, active.current]);
    const step = { before, after, start: from, end, label, group: batch, time: Date.now() };
    start.current = null;
    revision.current++;
    setLog((current) => appendHistory(current, step));
    setMessage("");
  }, []);

  function capture(
    event: SyntheticEvent<HTMLElement>,
    phase: "before" | "input" | "focus" | "action"
  ) {
    const source = event.target;
    const boundary = event.currentTarget;
    if (!(source instanceof Element) || !boundary.contains(source)) return;
    if (boundary !== surface.current?.element) root.current = boundary;
    if (source.closest("[data-visual-history]," + local)) return;
    const target = captureHistoryTarget(boundary, source);
    if (phase === "focus" || phase === "action") {
      group.current++;
      start.current = null;
    }
    if (phase === "before") start.current = target;
    if (phase === "input") {
      const prior = start.current ?? focus.current;
      start.current =
        source.closest(typing) && prior.id === target.id && prior.label === target.label
          ? prior
          : target;
      const type = (event.nativeEvent as InputEvent).inputType ?? "";
      if (
        type &&
        !/^(insertText|insertCompositionText|deleteContentBackward|deleteContentForward)$/.test(
          type
        )
      ) {
        group.current++;
        active.current = "";
        focus.current = target;
        return;
      }
    }
    const text = source.closest(typing);
    active.current = text
      ? JSON.stringify([target.id, target.label, target.item, target.path, target.language])
      : "";
    focus.current = target;
  }

  async function apply(action: HistoryAction) {
    if (disabled || lock.current) return;
    const result = stepHistory(log, action);
    if (!result) return;
    lock.current = true;
    setPending(true);
    group.current++;
    const token = ++revision.current;
    try {
      const target = { ...result.target };
      await onRestore(result.value, target);
      if (token !== revision.current) return;
      setLog(result.next);
      setMessage(
        (action === "undo" ? t("common.history.undone") : t("common.history.redone")) +
          " " +
          result.label
      );
      await nextFrame();
      await nextFrame();
      const modal = surface.current;
      if (modal && modal.element.dataset.historyScope !== target.scope) {
        modal.close();
        await nextFrame();
      }
      const host = surface.current?.element ?? root.current;
      if (token === revision.current && host?.isConnected) {
        await restoreHistoryTarget(host, target);
      }
    } catch {
      if (token === revision.current) setMessage(t("common.history.failed"));
    } finally {
      lock.current = false;
      setPending(false);
    }
  }

  const boundaryProps: HTMLAttributes<HTMLElement> = {
    onFocusCapture: (event) => capture(event, "focus"),
    onPointerDownCapture: (event) => capture(event, "action"),
    onClickCapture: (event) => capture(event, "action"),
    onBeforeInputCapture: (event) => capture(event, "before"),
    onInputCapture: (event) => capture(event, "input"),
    onKeyDownCapture: (event) => {
      if (
        event.defaultPrevented ||
        event.nativeEvent.isComposing ||
        !(event.target instanceof Element) ||
        !event.currentTarget.contains(event.target) ||
        event.target.closest(local)
      )
        return;
      const key = event.key.toLowerCase();
      if (
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        (key === "z" || key === "y" || event.code === "KeyZ" || event.code === "KeyY")
      ) {
        const action = key === "y" || event.code === "KeyY" || event.shiftKey ? "redo" : "undo";
        if (
          !lock.current &&
          !(action === "undo" ? log.past : log.future).length &&
          event.target.closest(".cm-editor")
        )
          return;
        event.preventDefault();
        event.stopPropagation();
        void apply(action);
        return;
      }
      capture(
        event,
        event.key.startsWith("Arrow") || ["Enter", "Home", "End", "Tab"].includes(event.key)
          ? "action"
          : "before"
      );
    }
  };
  const controls = (
    <div
      data-visual-history
      role="group"
      aria-label={t("common.history.group")}
      className={styles.controls}
    >
      {(["undo", "redo"] as const).map((action) => {
        const isUndo = action === "undo";
        const name = isUndo ? t("common.history.undo") : t("common.history.redo");
        const step = (isUndo ? log.past : log.future).at(-1);
        const Icon = isUndo === (direction !== "rtl") ? Undo2 : Redo2;
        const keys = isUndo ? "Ctrl+Z" : "Ctrl+Shift+Z";
        return (
          <button
            type="button"
            key={action}
            aria-label={name}
            data-history-action={action}
            title={[name, step?.label, keys].filter(Boolean).join(" · ")}
            aria-keyshortcuts={
              isUndo ? "Control+z Meta+z" : "Control+Shift+z Meta+Shift+z Control+y"
            }
            disabled={!step || disabled || pending}
            onClick={() => void apply(action)}
          >
            <Icon aria-hidden size={17} />
          </button>
        );
      })}
      <span className={styles.live} role="status">
        {message}
      </span>
    </div>
  );
  return { record, clear, controls, boundaryProps, pending, surface };
}
