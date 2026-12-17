import { describe, expect, it } from "vitest";

import {
  cleanupPopupDismissals,
  dismissPopup,
  isPopupDismissed,
  popupDismissalKeys,
  type PopupStoragePair
} from "./popup-dismissal";

class MemoryStorage implements Storage {
  private readonly data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.get(key) ?? null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, value);
  }
}

function pair(): PopupStoragePair {
  return { local: new MemoryStorage(), session: new MemoryStorage() };
}

describe("popup dismissal storage", () => {
  it("uses namespaced session/persistent keys and resets on public revision", () => {
    const storage = pair();
    dismissPopup("campaign-1", 2, false, storage);
    expect(isPopupDismissed("campaign-1", 2, storage)).toBe(true);
    expect(isPopupDismissed("campaign-1", 3, storage)).toBe(false);
    expect(popupDismissalKeys("campaign-1", 2)).toEqual({
      persistent: "taskedin:popup:persistent:campaign-1:r2",
      session: "taskedin:popup:session:campaign-1:r2"
    });
  });

  it("stores only an opaque flag and bounds old-revision cleanup", () => {
    const storage = pair();
    for (let revision = 1; revision <= 12; revision += 1) {
      storage.local.setItem(popupDismissalKeys("campaign-1", revision).persistent, "1");
    }
    dismissPopup("campaign-1", 13, true, storage);
    cleanupPopupDismissals([{ id: "campaign-1", publicRevision: 13 }], storage);
    expect(storage.local.getItem(popupDismissalKeys("campaign-1", 13).persistent)).toBe("1");
    expect(storage.local.length).toBe(7);
    expect(JSON.stringify(storage)).not.toMatch(/headline|email|description/i);
  });

  it("cleans stale keys from both scopes when a campaign is encountered", () => {
    const storage = pair();
    for (let revision = 1; revision <= 3; revision += 1) {
      const keys = popupDismissalKeys("campaign-1", revision);
      storage.local.setItem(keys.persistent, "1");
      storage.session.setItem(keys.session, "1");
    }

    expect(isPopupDismissed("campaign-1", 4, storage)).toBe(false);
    cleanupPopupDismissals([{ id: "campaign-1", publicRevision: 4 }], storage);
    expect(storage.local.length).toBe(0);
    expect(storage.session.length).toBe(0);
  });

  it.each([false, true])(
    "never removes a newer dismissal in an old tab (persistent=%s)",
    (persistent) => {
      const storage = pair();
      dismissPopup("campaign-1", 11, persistent, storage);
      dismissPopup("campaign-2", 1, persistent, storage);
      dismissPopup("campaign-1", 9, persistent, storage);
      cleanupPopupDismissals([{ id: "campaign-1", publicRevision: 10 }], storage);
      expect(isPopupDismissed("campaign-1", 9, storage)).toBe(false);
      expect(isPopupDismissed("campaign-1", 10, storage)).toBe(false);
      expect(isPopupDismissed("campaign-1", 11, storage)).toBe(true);
      expect(isPopupDismissed("campaign-2", 1, storage)).toBe(true);
    }
  );

  it("falls back to in-memory suppression when browser storage throws", () => {
    const broken = {
      length: 0,
      clear() {
        throw new Error("blocked");
      },
      getItem() {
        throw new Error("blocked");
      },
      key() {
        throw new Error("blocked");
      },
      removeItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      }
    } as Storage;
    const storage = { local: broken, session: broken };
    dismissPopup("private-mode", 1, true, storage);
    expect(isPopupDismissed("private-mode", 1, storage)).toBe(true);
  });
});
