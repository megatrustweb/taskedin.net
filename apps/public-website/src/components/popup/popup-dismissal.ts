const namespace = "taskedin:popup";
const fallbackDismissals = new Set<string>();
const maximumCleanupRemovals = 6;
const maximumInspectedKeys = 64;

export interface PopupStoragePair {
  local: Storage;
  session: Storage;
}

export function popupDismissalKeys(campaignId: string, publicRevision: number) {
  return {
    persistent: `${namespace}:persistent:${campaignId}:r${publicRevision}`,
    session: `${namespace}:session:${campaignId}:r${publicRevision}`
  };
}

export function browserPopupStorage(): PopupStoragePair {
  return {
    local: safeBrowserStorage(() => window.localStorage),
    session: safeBrowserStorage(() => window.sessionStorage)
  };
}

export function isPopupDismissed(
  campaignId: string,
  publicRevision: number,
  storage: PopupStoragePair
): boolean {
  const keys = popupDismissalKeys(campaignId, publicRevision);
  return (
    fallbackDismissals.has(keys.session) ||
    fallbackDismissals.has(keys.persistent) ||
    safeGet(storage.session, keys.session) === "1" ||
    safeGet(storage.local, keys.persistent) === "1"
  );
}

export function dismissPopup(
  campaignId: string,
  publicRevision: number,
  persistent: boolean,
  storage: PopupStoragePair
) {
  const keys = popupDismissalKeys(campaignId, publicRevision);
  const target = persistent ? storage.local : storage.session;
  const key = persistent ? keys.persistent : keys.session;
  try {
    target.setItem(key, "1");
  } catch {
    fallbackDismissals.add(key);
  }
}

export function clearPopupDismissal(
  campaignId: string,
  publicRevision: number,
  storage: PopupStoragePair
) {
  const keys = popupDismissalKeys(campaignId, publicRevision);
  for (const [target, key] of [
    [storage.local, keys.persistent],
    [storage.session, keys.session]
  ] as const) {
    fallbackDismissals.delete(key);
    try {
      target.removeItem(key);
    } catch {
      /* in-memory state is already cleared */
    }
  }
}

function safeGet(storage: Storage, key: string): string | null {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
}

function safeBrowserStorage(read: () => Storage): Storage {
  try {
    return read();
  } catch {
    return unavailableStorage;
  }
}

const unavailableStorage: Storage = {
  get length(): number {
    throw new Error("Browser storage is unavailable.");
  },
  clear() {
    throw new Error("Browser storage is unavailable.");
  },
  getItem() {
    throw new Error("Browser storage is unavailable.");
  },
  key() {
    throw new Error("Browser storage is unavailable.");
  },
  removeItem() {
    throw new Error("Browser storage is unavailable.");
  },
  setItem() {
    throw new Error("Browser storage is unavailable.");
  }
};

// Sweep each storage area once per page, off the opening/closing path. An
// older tab must never erase an explicit dismissal from a newer revision.
export function cleanupPopupDismissals(
  campaigns: readonly { id: string; publicRevision: number }[],
  storage: PopupStoragePair
) {
  const current = new Map(campaigns.map(({ id, publicRevision }) => [id, publicRevision]));
  cleanupOldRevisions(storage.local, current, "persistent");
  cleanupOldRevisions(storage.session, current, "session");
}

function cleanupOldRevisions(storage: Storage, current: Map<string, number>, scope: string) {
  const prefix = `${namespace}:${scope}:`;
  try {
    const count = Math.min(storage.length, maximumInspectedKeys);
    const stale: string[] = [];
    for (let index = 0; index < count && stale.length < maximumCleanupRemovals; index++) {
      const key = storage.key(index);
      if (!key?.startsWith(prefix)) continue;
      const [, id, revision] =
        /^([a-zA-Z0-9_-]+):r([1-9][0-9]*)$/.exec(key.slice(prefix.length)) ?? [];
      if (id && Number(revision) < (current.get(id) ?? 0)) stale.push(key);
    }
    for (const key of stale) {
      storage.removeItem(key);
      fallbackDismissals.delete(key);
    }
  } catch {
    // Privacy modes may prohibit enumeration/removal; current-revision fallback remains effective.
  }
}
