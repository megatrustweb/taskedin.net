export type CustomCodeConsoleLevel = "debug" | "info" | "log" | "warn" | "error";

export type CustomCodeDiagnostic =
  | { type: "console"; level: CustomCodeConsoleLevel; message: string }
  | { type: "runtime-error"; message: string };

export type CustomCodeFrameMessage =
  | { type: "ready" }
  | { type: "heartbeat" }
  | { type: "height"; height: number }
  | { type: "runtime-error" }
  | CustomCodeDiagnostic;

export interface CustomCodeMessageBudget {
  diagnosticCount: number;
  heightCount: number;
  heightWindowStartedAt: number;
}

interface CustomCodeMessageEvent {
  data: unknown;
  origin: string;
  source: MessageEventSource | null;
}

interface CustomCodeMessageExpected {
  budget: CustomCodeMessageBudget;
  diagnosticsEnabled: boolean;
  instanceToken: string;
  now: number;
  source: MessageEventSource | null;
}

export function createCustomCodeMessageBudget(now: number): CustomCodeMessageBudget {
  return { diagnosticCount: 0, heightCount: 0, heightWindowStartedAt: now };
}

export function parseCustomCodeFrameMessage(
  event: CustomCodeMessageEvent,
  expected: CustomCodeMessageExpected
): { budget: CustomCodeMessageBudget; message: CustomCodeFrameMessage } | null {
  if (
    event.origin !== "null" ||
    !event.source ||
    !expected.source ||
    event.source !== expected.source
  ) {
    return null;
  }

  try {
    const data = plainRecord(event.data);
    if (
      !data ||
      data.version !== 1 ||
      data.instanceToken !== expected.instanceToken ||
      typeof data.type !== "string"
    ) {
      return null;
    }

    if (data.type === "ready") {
      return hasExactKeys(data, ["version", "instanceToken", "type"])
        ? { budget: expected.budget, message: { type: "ready" } }
        : null;
    }

    if (data.type === "heartbeat") {
      return hasExactKeys(data, ["version", "instanceToken", "type"])
        ? { budget: expected.budget, message: { type: "heartbeat" } }
        : null;
    }

    if (data.type === "height") {
      if (
        !hasExactKeys(data, ["version", "instanceToken", "type", "height"]) ||
        typeof data.height !== "number" ||
        !Number.isFinite(data.height) ||
        data.height < 0 ||
        data.height > 100_000
      ) {
        return null;
      }
      const budget = currentHeightBudget(expected.budget, expected.now);
      if (budget.heightCount >= 10) return null;
      return {
        budget: { ...budget, heightCount: budget.heightCount + 1 },
        message: { height: data.height, type: "height" }
      };
    }

    if (data.type === "runtime-error") {
      if (!expected.diagnosticsEnabled) {
        return hasExactKeys(data, ["version", "instanceToken", "type"])
          ? { budget: expected.budget, message: { type: "runtime-error" } }
          : null;
      }
      if (
        !hasExactKeys(data, ["version", "instanceToken", "type", "message"]) ||
        !isBoundedDiagnostic(data.message) ||
        expected.budget.diagnosticCount >= 100
      ) {
        return null;
      }
      return {
        budget: {
          ...expected.budget,
          diagnosticCount: expected.budget.diagnosticCount + 1
        },
        message: { message: data.message, type: "runtime-error" }
      };
    }

    if (data.type === "console" && expected.diagnosticsEnabled) {
      if (
        !hasExactKeys(data, ["version", "instanceToken", "type", "level", "message"]) ||
        !isConsoleLevel(data.level) ||
        !isBoundedDiagnostic(data.message) ||
        expected.budget.diagnosticCount >= 100
      ) {
        return null;
      }
      return {
        budget: {
          ...expected.budget,
          diagnosticCount: expected.budget.diagnosticCount + 1
        },
        message: { level: data.level, message: data.message, type: "console" }
      };
    }
  } catch {
    return null;
  }

  return null;
}

function plainRecord(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null
    ? (value as Record<string, unknown>)
    : null;
}

function hasExactKeys(record: Record<string, unknown>, expected: string[]): boolean {
  const keys = Object.keys(record).sort();
  const expectedKeys = [...expected].sort();
  return (
    keys.length === expectedKeys.length && expectedKeys.every((key, index) => key === keys[index])
  );
}

function currentHeightBudget(
  budget: CustomCodeMessageBudget,
  now: number
): CustomCodeMessageBudget {
  if (now < budget.heightWindowStartedAt || now - budget.heightWindowStartedAt >= 1000) {
    return { ...budget, heightCount: 0, heightWindowStartedAt: now };
  }
  return budget;
}

function isBoundedDiagnostic(value: unknown): value is string {
  return typeof value === "string" && new TextEncoder().encode(value).byteLength <= 4096;
}

function isConsoleLevel(value: unknown): value is CustomCodeConsoleLevel {
  return typeof value === "string" && ["debug", "info", "log", "warn", "error"].includes(value);
}
