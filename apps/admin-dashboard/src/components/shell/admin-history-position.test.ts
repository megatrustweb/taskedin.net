import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { historyRestorationDelta } from "./admin-history-position";

describe("Admin history position tracking", () => {
  it("restores the exact source entry after rejected backward and forward traversal", () => {
    expect(historyRestorationDelta({ from: 4, to: 3 })).toBe(1);
    expect(historyRestorationDelta({ from: 3, to: 4 })).toBe(-1);
    expect(historyRestorationDelta({ from: 4, to: 4 })).toBeNull();
    expect(historyRestorationDelta(null)).toBeNull();
  });

  it("is owned by the persistent Admin route shell", () => {
    const source = readFileSync(new URL("./admin-route-progress.tsx", import.meta.url), "utf8");
    expect(source).toContain("startAdminHistoryPositionTracking");
  });
});
