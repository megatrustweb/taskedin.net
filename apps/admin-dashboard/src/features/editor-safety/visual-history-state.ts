import type { HistoryTarget } from "./history-target";

export interface HistoryStep<T> {
  before: T;
  after: T;
  start: HistoryTarget;
  end: HistoryTarget;
  group?: string;
  label: string;
  time: number;
}
export type HistoryAction = "undo" | "redo";
export interface HistoryLog<T> {
  past: HistoryStep<T>[];
  future: HistoryStep<T>[];
}
export const emptyHistory = <T>(): HistoryLog<T> => ({ past: [], future: [] });

// Values are immutable editor objects. Keep references to the affected section,
// not serialized copies of every section, media file or live preview.
const limit = 100;
export function appendHistory<T>(log: HistoryLog<T>, step: HistoryStep<T>): HistoryLog<T> {
  const last = log.past.at(-1);
  const merge =
    last &&
    step.group &&
    last.group === step.group &&
    step.time - last.time <= 750 &&
    log.future.length === 0;
  const past = merge
    ? [...log.past.slice(0, -1), { ...step, before: last.before, start: last.start }]
    : [...log.past.slice(1 - limit), step];
  return { past, future: [] };
}

export function stepHistory<T>(log: HistoryLog<T>, action: HistoryAction) {
  const undo = action === "undo";
  const step = (undo ? log.past : log.future).at(-1);
  if (!step) return null;
  return {
    value: undo ? step.before : step.after,
    target: undo ? step.start : step.end,
    label: step.label,
    next: undo
      ? { past: log.past.slice(0, -1), future: [...log.future, step] }
      : { past: [...log.past, step], future: log.future.slice(0, -1) }
  };
}
