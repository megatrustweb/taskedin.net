import type { CustomCodePreviewStates } from "./custom-code-preview-state";
import type { PreviewWidgetLayout } from "./types";

export const previewMessageTypes = {
  action: "taskedin:preview-action",
  error: "taskedin:preview-error",
  height: "taskedin:preview-height",
  page: "taskedin:page-preview",
  parentReady: "taskedin:preview-parent-ready",
  ready: "taskedin:preview-ready",
  select: "taskedin:preview-select",
  reorder: "taskedin:preview-reorder",
  sort: "taskedin:preview-sort",
  viewport: "taskedin:preview-viewport",
  wheelRelease: "taskedin:preview-wheel-release"
} as const;

type PreviewIncoming =
  | { type: "ready"; documentTime?: number }
  | { type: "error" }
  | { type: "select"; sectionId: string }
  | { type: "action"; action: PreviewSectionAction; sectionId: string }
  | { type: "reorder" | "sort"; activeId: string; overId: string }
  | { type: "wheel-release"; deltaY: number }
  | {
      type: "height";
      height: number;
      layouts: Record<string, PreviewWidgetLayout>;
      viewportWidth?: number;
    }
  | {
      type: "custom-code-diagnostic";
      sectionId: string;
      instanceToken: string;
      message: string;
    };

interface PreviewMessageLike {
  data: unknown;
  origin: string;
  source: MessageEventSource | null;
}

export type PreviewSectionAction = "add-before" | "edit" | "duplicate" | "visibility" | "delete";
export function parsePreviewMessage(
  event: PreviewMessageLike,
  expected: {
    origin: string;
    source: MessageEventSource | null;
    customCode?: {
      acceptedCount: number;
      preview: CustomCodePreviewStates;
      selectedSectionId: string;
    };
  }
): PreviewIncoming | null {
  if (!expected.source || event.origin !== expected.origin || event.source !== expected.source)
    return null;
  const message = plainObject(event.data);
  if (!message) return null;
  if (message.type === "taskedin:custom-code-diagnostics") {
    return parseCustomCodeDiagnostic(message, expected.customCode);
  }
  if (message.type === previewMessageTypes.ready) {
    const time = message.documentTime;
    return typeof time === "number" && Number.isFinite(time)
      ? { type: "ready", documentTime: time }
      : { type: "ready" };
  }
  if (message.type === previewMessageTypes.error) return { type: "error" };
  if (message.type === previewMessageTypes.select && typeof message.widgetId === "string") {
    return { sectionId: message.widgetId, type: "select" };
  }
  if (
    message.type === previewMessageTypes.action &&
    typeof message.widgetId === "string" &&
    isPreviewAction(message.action)
  ) {
    return { action: message.action, sectionId: message.widgetId, type: "action" };
  }
  if (
    (message.type === previewMessageTypes.reorder || message.type === previewMessageTypes.sort) &&
    typeof message.activeId === "string" &&
    message.activeId.length > 0 &&
    message.activeId.length <= 128 &&
    typeof message.overId === "string" &&
    message.overId.length > 0 &&
    message.overId.length <= 128
  ) {
    return {
      activeId: message.activeId,
      overId: message.overId,
      type: message.type === previewMessageTypes.sort ? "sort" : "reorder"
    };
  }
  if (
    message.type === previewMessageTypes.wheelRelease &&
    typeof message.deltaY === "number" &&
    Number.isFinite(message.deltaY)
  ) {
    return { deltaY: clamp(message.deltaY, -240, 240), type: "wheel-release" };
  }
  if (
    message.type === previewMessageTypes.height &&
    typeof message.height === "number" &&
    Number.isFinite(message.height)
  ) {
    const width = message.viewportWidth;
    if (
      width !== undefined &&
      (typeof width !== "number" || !Number.isSafeInteger(width) || width <= 0)
    )
      return null;
    return {
      height: clamp(Math.ceil(message.height), 560, 50000),
      layouts: parseLayouts(message.widgets),
      ...(width === undefined ? {} : { viewportWidth: width }),
      type: "height"
    };
  }
  return null;
}

function parseCustomCodeDiagnostic(
  message: Record<string, unknown>,
  expected:
    | {
        acceptedCount: number;
        preview: CustomCodePreviewStates;
        selectedSectionId: string;
      }
    | undefined
): PreviewIncoming | null {
  if (
    !expected ||
    !Number.isInteger(expected.acceptedCount) ||
    expected.acceptedCount < 0 ||
    expected.acceptedCount >= 100
  ) {
    return null;
  }
  if (!hasExactKeys(message, ["type", "sectionId", "instanceToken", "diagnostic"])) return null;
  if (
    message.sectionId !== expected.selectedSectionId ||
    typeof message.instanceToken !== "string" ||
    expected.preview[expected.selectedSectionId]?.instanceToken !== message.instanceToken
  ) {
    return null;
  }
  const diagnostic = plainObject(message.diagnostic);
  if (!diagnostic || !isBoundedDiagnostic(diagnostic.message)) return null;
  const safeMessage =
    diagnostic.type === "console" &&
    hasExactKeys(diagnostic, ["type", "level", "message"]) &&
    isConsoleLevel(diagnostic.level)
      ? boundedDiagnosticString(`[${diagnostic.level}] `, diagnostic.message)
      : diagnostic.type === "runtime-error" && hasExactKeys(diagnostic, ["type", "message"])
        ? boundedDiagnosticString("[error] ", diagnostic.message)
        : null;
  if (!safeMessage) return null;
  return {
    instanceToken: message.instanceToken,
    message: safeMessage,
    sectionId: expected.selectedSectionId,
    type: "custom-code-diagnostic"
  };
}

function isPreviewAction(value: unknown): value is PreviewSectionAction {
  return ["add-before", "edit", "duplicate", "visibility", "delete"].includes(String(value));
}

function parseLayouts(value: unknown): Record<string, PreviewWidgetLayout> {
  if (!Array.isArray(value)) return {};
  return Object.fromEntries(
    value.flatMap((candidate) => {
      if (!candidate || typeof candidate !== "object") return [];
      const item = candidate as Record<string, unknown>;
      if (
        typeof item.id !== "string" ||
        typeof item.top !== "number" ||
        !Number.isFinite(item.top) ||
        item.top < 0 ||
        typeof item.height !== "number" ||
        !Number.isFinite(item.height) ||
        item.height < 0
      ) {
        return [];
      }
      return [[item.id, { height: item.height, top: item.top }]];
    })
  );
}

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function plainObject(value: unknown): Record<string, unknown> | null {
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

function isBoundedDiagnostic(value: unknown): value is string {
  return typeof value === "string" && new TextEncoder().encode(value).byteLength <= 4096;
}

function isConsoleLevel(value: unknown): value is "debug" | "info" | "log" | "warn" | "error" {
  return typeof value === "string" && ["debug", "info", "log", "warn", "error"].includes(value);
}

function boundedDiagnosticString(prefix: string, message: string): string {
  const encoder = new TextEncoder();
  let byteLength = encoder.encode(prefix).byteLength;
  let output = prefix;
  for (const character of message) {
    const size = encoder.encode(character).byteLength;
    if (byteLength + size > 4096) break;
    output += character;
    byteLength += size;
  }
  return output;
}
