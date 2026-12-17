import type { CustomCodeDiagnostic } from "../../components/custom-code/custom-code-messages";
import type { CustomCodePreviewRuntime } from "../../lib/types";

export function isCustomCodePreviewRuntime(value: unknown): value is CustomCodePreviewRuntime {
  const item = plainObject(value);
  return Boolean(
    item &&
    Object.keys(item).length === 2 &&
    typeof item.executeJavaScript === "boolean" &&
    typeof item.instanceToken === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      item.instanceToken
    )
  );
}

export function customCodePreviewRuntimeFromWidget(
  value: unknown
): CustomCodePreviewRuntime | undefined {
  const widget = plainObject(value);
  return widget && isCustomCodePreviewRuntime(widget.customCodePreview)
    ? widget.customCodePreview
    : undefined;
}

export function customCodeDiagnosticsMessage(
  sectionId: string,
  instanceToken: string,
  diagnostic: CustomCodeDiagnostic
) {
  return {
    type: "taskedin:custom-code-diagnostics" as const,
    sectionId,
    instanceToken,
    diagnostic
  };
}

function plainObject(value: unknown): Record<string, unknown> | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const prototype = Object.getPrototypeOf(value);
  return prototype === Object.prototype || prototype === null
    ? (value as Record<string, unknown>)
    : null;
}
