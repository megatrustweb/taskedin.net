import { describe, expect, it } from "vitest";
import { createThumbnailQueue } from "./thumbnail-scheduler";

describe("thumbnail document scheduling", () => {
  it("skips scrolled-past requests and releases each slot only once", () => {
    const schedule = createThumbnailQueue(2);
    const shown: number[] = [];
    const add = (id: number) => schedule(() => shown.push(id));
    const first = add(1);
    const second = add(2);
    const skipped = add(3);
    const fourth = add(4);
    expect(shown).toEqual([1, 2]);
    skipped();
    first();
    add(5);
    first();
    skipped();
    expect(shown).toEqual([1, 2, 4]);
    second();
    fourth();
    expect(shown).toEqual([1, 2, 4, 5]);
  });
});
