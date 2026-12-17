import { z } from "zod";
import { sectionBackgroundSchema } from "./section-background-schema.ts";

import type { SupportedLanguage } from "./enums.ts";

export const CUSTOM_CODE_RENDERER_KEY = "custom_code" as const;
export const CUSTOM_CODE_PRESET = "sandboxed" as const;
export const CUSTOM_CODE_BLOCK_KEY = "global.custom_code.sandboxed" as const;
export const CUSTOM_CODE_MAX_INSTANCES = 3;
export const CUSTOM_CODE_FIELD_MAX_BYTES = 64 * 1024;
export const CUSTOM_CODE_COMBINED_MAX_BYTES = 256 * 1024;

const customCodeLayoutSchema = z.enum(["contained", "full_bleed"]);
const customCodeMinHeightSchema = z.union([
  z.literal(160),
  z.literal(240),
  z.literal(320),
  z.literal(480)
]);
const customCodeFallbackHeightSchema = z.union([
  z.literal(320),
  z.literal(480),
  z.literal(640),
  z.literal(800),
  z.literal(1200)
]);
const customCodeMaxHeightSchema = z.union([
  z.literal(800),
  z.literal(1200),
  z.literal(1600),
  z.literal(2000),
  z.literal(2400)
]);

const sourceStringSchema = z.string().superRefine((value, context) => {
  if (utf8ByteLength(value) > CUSTOM_CODE_FIELD_MAX_BYTES) {
    context.addIssue({
      code: "custom",
      message: `Source must not exceed ${CUSTOM_CODE_FIELD_MAX_BYTES} UTF-8 bytes.`
    });
  }
});

const frameTitleSchema = z
  .string()
  .trim()
  .refine((value) => Array.from(value).length <= 160, {
    message: "Frame title must not exceed 160 Unicode characters."
  });

export const customCodeFrameSchema = z
  .object({
    layout: customCodeLayoutSchema.default("contained"),
    minHeight: customCodeMinHeightSchema.default(160),
    fallbackHeight: customCodeFallbackHeightSchema.default(480),
    maxHeight: customCodeMaxHeightSchema.default(2400)
  })
  .strict()
  .superRefine((frame, context) => {
    if (frame.minHeight > frame.fallbackHeight) {
      context.addIssue({
        code: "custom",
        path: ["fallbackHeight"],
        message: "Fallback height must be greater than or equal to minimum height."
      });
    }
    if (frame.fallbackHeight > frame.maxHeight) {
      context.addIssue({
        code: "custom",
        path: ["maxHeight"],
        message: "Maximum height must be greater than or equal to fallback height."
      });
    }
  });

export const customCodeLocalizedContentSchema = z
  .object({
    version: z.literal(1),
    html: sourceStringSchema,
    frameTitle: frameTitleSchema
  })
  .strict();

export const customCodeConfigSchema = z
  .object({
    version: z.literal(1),
    sectionBackground: sectionBackgroundSchema.optional(),
    css: sourceStringSchema.default(""),
    javascript: sourceStringSchema.default(""),
    javascriptEnabled: z.boolean().default(false),
    frame: customCodeFrameSchema.default({
      layout: "contained",
      minHeight: 160,
      fallbackHeight: 480,
      maxHeight: 2400
    })
  })
  .strict();

export const customCodeWriteSchema = z
  .object({
    contentAr: customCodeLocalizedContentSchema,
    contentEn: customCodeLocalizedContentSchema,
    config: customCodeConfigSchema
  })
  .strict()
  .superRefine((value, context) => {
    const total = [
      value.contentAr.html,
      value.contentEn.html,
      value.config.css,
      value.config.javascript
    ].reduce((sum, source) => sum + utf8ByteLength(source), 0);
    if (total > CUSTOM_CODE_COMBINED_MAX_BYTES) {
      context.addIssue({
        code: "custom",
        path: ["source"],
        message: `Combined source must not exceed ${CUSTOM_CODE_COMBINED_MAX_BYTES} UTF-8 bytes.`
      });
    }
  });

export const customCodePublicContentSchema = z
  .object({
    version: z.literal(1),
    frameTitle: frameTitleSchema
  })
  .strict();

export const customCodePublicConfigSchema = z
  .object({
    version: z.literal(1),
    sectionBackground: sectionBackgroundSchema.optional(),
    frame: customCodeFrameSchema,
    instanceToken: z.string().uuid()
  })
  .strict();

export const publicCustomCodeSourceSchema = z
  .object({
    version: z.literal(1),
    pageWidgetId: z.string().uuid(),
    language: z.enum(["ar", "en"]),
    html: sourceStringSchema,
    css: sourceStringSchema,
    javascript: sourceStringSchema,
    javascriptEnabled: z.boolean(),
    frameTitle: frameTitleSchema,
    frame: customCodeFrameSchema
  })
  .strict();

export type CustomCodeFrame = z.infer<typeof customCodeFrameSchema>;
export type CustomCodeLocalizedContent = z.infer<typeof customCodeLocalizedContentSchema>;
export type CustomCodeConfig = z.infer<typeof customCodeConfigSchema>;
export type CustomCodeWrite = z.infer<typeof customCodeWriteSchema>;
export type CustomCodePublicContent = z.infer<typeof customCodePublicContentSchema>;
export type CustomCodePublicConfig = z.infer<typeof customCodePublicConfigSchema>;
export type PublicCustomCodeSource = z.infer<typeof publicCustomCodeSourceSchema>;

export function defaultCustomCodeLocalizedContent(
  language: SupportedLanguage
): CustomCodeLocalizedContent {
  return {
    version: 1,
    html: "",
    frameTitle: language === "ar" ? "محتوى مخصص" : "Custom content"
  };
}

export function defaultCustomCodeConfig(): CustomCodeConfig {
  return {
    version: 1,
    css: "",
    javascript: "",
    javascriptEnabled: false,
    frame: {
      layout: "contained",
      minHeight: 160,
      fallbackHeight: 480,
      maxHeight: 2400
    }
  };
}

export function parseCustomCodeWrite(value: unknown): CustomCodeWrite {
  return customCodeWriteSchema.parse(value);
}

export function utf8ByteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}
