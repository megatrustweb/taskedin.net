import {
  CUSTOM_CODE_COMBINED_MAX_BYTES,
  CUSTOM_CODE_FIELD_MAX_BYTES,
  customCodeWriteSchema,
  defaultCustomCodeConfig,
  defaultCustomCodeLocalizedContent,
  utf8ByteLength,
  type CustomCodeFrame,
  type CustomCodeWrite
} from "@taskedin/shared-types-validation";

import type { SectionEditorValue } from "../types";
import { readSectionBackground } from "@taskedin/shared-types-validation/section-background";

export type CustomCodeEditorLanguage = "ar" | "en";
export type CustomCodeSharedSource = "css" | "javascript";

export interface CustomCodeEditorIssue {
  message: string;
  path: string;
}

export interface CustomCodeByteMeter {
  bytes: number;
  limit: number;
  over: boolean;
}

export interface CustomCodeByteMeters {
  htmlAr: CustomCodeByteMeter;
  htmlEn: CustomCodeByteMeter;
  css: CustomCodeByteMeter;
  javascript: CustomCodeByteMeter;
  combined: CustomCodeByteMeter;
}

export const customCodeFrameOptions = {
  layout: ["contained", "full_bleed"],
  minHeight: [160, 240, 320, 480],
  fallbackHeight: [320, 480, 640, 800, 1200],
  maxHeight: [800, 1200, 1600, 2000, 2400]
} as const;

export function parseCustomCodeEditorValue(value: SectionEditorValue): {
  draft: CustomCodeWrite;
  issues: CustomCodeEditorIssue[];
} {
  const candidate = {
    contentAr: value.contentAr,
    contentEn: value.contentEn,
    config: value.config
  };
  const parsed = customCodeWriteSchema.safeParse(candidate);
  if (parsed.success) return { draft: parsed.data, issues: [] };

  return {
    draft: {
      contentAr: normalizedLocalizedContent(value.contentAr, "ar"),
      contentEn: normalizedLocalizedContent(value.contentEn, "en"),
      config: normalizedConfig(value.config)
    },
    issues: parsed.error.issues.map((issue) => ({
      message: issue.message.slice(0, 240),
      path: safeIssuePath(issue.path)
    }))
  };
}

export function updateCustomCodeHtml(
  draft: CustomCodeWrite,
  language: CustomCodeEditorLanguage,
  html: string
): CustomCodeWrite {
  const key = language === "ar" ? "contentAr" : "contentEn";
  return { ...draft, [key]: { ...draft[key], html } };
}

export function updateCustomCodeFrameTitle(
  draft: CustomCodeWrite,
  language: CustomCodeEditorLanguage,
  frameTitle: string
): CustomCodeWrite {
  const key = language === "ar" ? "contentAr" : "contentEn";
  return { ...draft, [key]: { ...draft[key], frameTitle } };
}

export function updateCustomCodeSharedSource(
  draft: CustomCodeWrite,
  source: CustomCodeSharedSource,
  value: string
): CustomCodeWrite {
  return { ...draft, config: { ...draft.config, [source]: value } };
}

export function updateCustomCodeJavascriptEnabled(
  draft: CustomCodeWrite,
  javascriptEnabled: boolean
): CustomCodeWrite {
  return { ...draft, config: { ...draft.config, javascriptEnabled } };
}

export function updateCustomCodeFrame<Key extends keyof CustomCodeFrame>(
  draft: CustomCodeWrite,
  key: Key,
  value: CustomCodeFrame[Key]
): CustomCodeWrite {
  return {
    ...draft,
    config: {
      ...draft.config,
      frame: { ...draft.config.frame, [key]: value }
    }
  };
}

export function canRunCustomCodePreview(draft: CustomCodeWrite): boolean {
  return draft.config.javascriptEnabled;
}

export function customCodeByteMeters(draft: CustomCodeWrite): CustomCodeByteMeters {
  const htmlAr = sourceMeter(draft.contentAr.html);
  const htmlEn = sourceMeter(draft.contentEn.html);
  const css = sourceMeter(draft.config.css);
  const javascript = sourceMeter(draft.config.javascript);
  const combinedBytes = htmlAr.bytes + htmlEn.bytes + css.bytes + javascript.bytes;
  return {
    htmlAr,
    htmlEn,
    css,
    javascript,
    combined: {
      bytes: combinedBytes,
      limit: CUSTOM_CODE_COMBINED_MAX_BYTES,
      over: combinedBytes > CUSTOM_CODE_COMBINED_MAX_BYTES
    }
  };
}

export function toSectionEditorValue(
  draft: CustomCodeWrite,
  status: SectionEditorValue["status"]
): SectionEditorValue {
  return {
    contentAr: draft.contentAr,
    contentEn: draft.contentEn,
    config: draft.config,
    status
  };
}

function normalizedLocalizedContent(
  input: unknown,
  language: CustomCodeEditorLanguage
): CustomCodeWrite["contentAr"] {
  const fallback = defaultCustomCodeLocalizedContent(language);
  const object = record(input);
  return {
    version: 1,
    html: typeof object?.html === "string" ? object.html : fallback.html,
    frameTitle: typeof object?.frameTitle === "string" ? object.frameTitle : fallback.frameTitle
  };
}

function normalizedConfig(input: unknown): CustomCodeWrite["config"] {
  const fallback = defaultCustomCodeConfig();
  const object = record(input);
  const frame = record(object?.frame);
  const sectionBackground = readSectionBackground(object?.sectionBackground);
  return {
    version: 1,
    ...(sectionBackground ? { sectionBackground } : {}),
    css: typeof object?.css === "string" ? object.css : fallback.css,
    javascript: typeof object?.javascript === "string" ? object.javascript : fallback.javascript,
    javascriptEnabled:
      typeof object?.javascriptEnabled === "boolean"
        ? object.javascriptEnabled
        : fallback.javascriptEnabled,
    frame: {
      layout: includes(customCodeFrameOptions.layout, frame?.layout)
        ? frame.layout
        : fallback.frame.layout,
      minHeight: includes(customCodeFrameOptions.minHeight, frame?.minHeight)
        ? frame.minHeight
        : fallback.frame.minHeight,
      fallbackHeight: includes(customCodeFrameOptions.fallbackHeight, frame?.fallbackHeight)
        ? frame.fallbackHeight
        : fallback.frame.fallbackHeight,
      maxHeight: includes(customCodeFrameOptions.maxHeight, frame?.maxHeight)
        ? frame.maxHeight
        : fallback.frame.maxHeight
    }
  };
}

function sourceMeter(value: string): CustomCodeByteMeter {
  const bytes = utf8ByteLength(value);
  return { bytes, limit: CUSTOM_CODE_FIELD_MAX_BYTES, over: bytes > CUSTOM_CODE_FIELD_MAX_BYTES };
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function includes<const Values extends readonly (string | number)[]>(
  values: Values,
  value: unknown
): value is Values[number] {
  return values.some((candidate) => candidate === value);
}

function safeIssuePath(path: readonly PropertyKey[]): string {
  const parts = path.flatMap((part) =>
    typeof part === "string" && /^[a-zA-Z0-9_]+$/.test(part)
      ? [part]
      : typeof part === "number" && Number.isSafeInteger(part) && part >= 0
        ? [`[${part}]`]
        : []
  );
  return parts.join(".").replace(".[", "[") || "value";
}
