export const authSyncChannelName = "taskedin_admin_auth";
export const authSyncStorageKey = "taskedin_admin_auth_event";

export type AuthTransitionReason =
  | "authentication-required"
  | "signed-out"
  | "session-expired"
  | "session-ended";

export type SessionClearedReason = Exclude<AuthTransitionReason, "authentication-required">;

export type AuthSyncEvent =
  | {
      version: 1;
      type: "login";
      timestamp: number;
      nonce: string;
    }
  | {
      version: 1;
      type: "session-cleared";
      reason: SessionClearedReason;
      timestamp: number;
      nonce: string;
    };

export interface AuthTransition {
  nonce: string;
  kind: "login" | "session-cleared" | "authentication-required";
  reason?: AuthTransitionReason;
  origin: "local" | "remote";
}

const sessionClearedReasons = new Set<SessionClearedReason>([
  "signed-out",
  "session-expired",
  "session-ended"
]);

function createAuthNonce() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

export function createAuthTransition(
  kind: AuthTransition["kind"],
  origin: AuthTransition["origin"],
  reason?: AuthTransitionReason,
  nonce = createAuthNonce()
): AuthTransition {
  return { nonce, kind, origin, ...(reason ? { reason } : {}) };
}

export function createAuthSyncEvent(type: "login"): Extract<AuthSyncEvent, { type: "login" }>;
export function createAuthSyncEvent(
  type: "session-cleared",
  reason: SessionClearedReason
): Extract<AuthSyncEvent, { type: "session-cleared" }>;
export function createAuthSyncEvent(
  type: AuthSyncEvent["type"],
  reason?: SessionClearedReason
): AuthSyncEvent {
  const shared = {
    version: 1 as const,
    timestamp: Date.now(),
    nonce: createAuthNonce()
  };
  if (type === "login") return { ...shared, type };
  if (!reason) throw new Error("A session-cleared auth event requires a reason.");
  return { ...shared, type, reason };
}

function hasExactKeys(record: Record<string, unknown>, expected: string[]) {
  const actual = Object.keys(record).sort();
  return actual.length === expected.length && actual.every((key, index) => key === expected[index]);
}

export function parseAuthSyncEvent(value: unknown): AuthSyncEvent | null {
  let candidate = value;
  if (typeof value === "string") {
    try {
      candidate = JSON.parse(value) as unknown;
    } catch {
      return null;
    }
  }

  if (typeof candidate !== "object" || candidate === null || Array.isArray(candidate)) return null;
  const record = candidate as Record<string, unknown>;
  const hasSharedShape =
    record.version === 1 &&
    typeof record.timestamp === "number" &&
    Number.isFinite(record.timestamp) &&
    typeof record.nonce === "string" &&
    record.nonce.length > 0;
  if (!hasSharedShape) return null;

  if (record.type === "login") {
    return hasExactKeys(record, ["nonce", "timestamp", "type", "version"])
      ? (record as AuthSyncEvent)
      : null;
  }

  if (
    record.type === "session-cleared" &&
    typeof record.reason === "string" &&
    sessionClearedReasons.has(record.reason as SessionClearedReason) &&
    hasExactKeys(record, ["nonce", "reason", "timestamp", "type", "version"])
  ) {
    return record as AuthSyncEvent;
  }
  return null;
}

export function millisecondsUntilSessionExpiry(expiresAt: string, now = Date.now()) {
  const expiresAtMilliseconds = Date.parse(expiresAt);
  return Number.isFinite(expiresAtMilliseconds) ? expiresAtMilliseconds - now : 0;
}
