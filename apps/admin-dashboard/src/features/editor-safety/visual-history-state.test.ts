import { describe, expect, it } from "vitest";
import { appendHistory, emptyHistory, stepHistory } from "./visual-history-state";

function step(before: number, group?: string, time = 0) {
  return {
    before,
    after: before + 1,
    group,
    time,
    label: "text",
    start: { id: "before-" + before },
    end: { id: "after-" + before }
  };
}
describe("visual edit history", () => {
  it("merges a burst without losing its first selection or last caret", () => {
    const first = appendHistory(emptyHistory<number>(), step(1, "title"));
    const second = appendHistory(first, step(2, "title", 500));
    expect(first.past).toHaveLength(1);
    expect(second.past).toHaveLength(1);
    const undone = stepHistory(second, "undo")!;
    expect(undone).toMatchObject({ value: 1, target: { id: "before-1" } });
    expect(stepHistory(undone.next, "redo")).toMatchObject({ value: 3, target: { id: "after-2" } });
    expect(stepHistory(undone.next, "undo")).toBeNull();
  });
  it("separates fields, pauses, formatting and replacements after undo", () => {
    let log = emptyHistory<number>();
    for (const next of [step(0, "en"), step(1, "ar"), step(2, "ar", 800), step(3), step(4)])
      log = appendHistory(log, next);
    expect(log.past).toHaveLength(5);
    const previous = stepHistory(log, "undo")!.next;
    const fork = appendHistory(previous, step(10));
    expect(stepHistory(fork, "redo")).toBeNull();
    expect(stepHistory(fork, "undo")?.value).toBe(10);
  });
  it("bounds retained steps per open editor", () => {
    let log = emptyHistory<number>();
    for (let i = 0; i < 103; i++) log = appendHistory(log, step(i));
    expect(log.past).toHaveLength(100);
    expect(log.past[0].before).toBe(3);
  });
});
