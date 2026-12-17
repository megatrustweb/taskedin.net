import { z } from "zod";

export const supportedLanguageValues = ["ar", "en"] as const;
export const supportedLanguageSchema = z.enum(supportedLanguageValues);
export type SupportedLanguage = z.infer<typeof supportedLanguageSchema>;

export const defaultLanguageValues = supportedLanguageValues;
export const defaultLanguageSchema = z.enum(defaultLanguageValues);
export type DefaultLanguage = z.infer<typeof defaultLanguageSchema>;

export const pageStatusValues = ["draft", "published", "archived"] as const;
export const pageStatusSchema = z.enum(pageStatusValues);
export type PageStatus = z.infer<typeof pageStatusSchema>;

export const widgetStatusValues = ["draft", "active", "archived"] as const;
export const widgetStatusSchema = z.enum(widgetStatusValues);
export type WidgetStatus = z.infer<typeof widgetStatusSchema>;

export const requestStatusValues = ["new", "in_progress", "resolved"] as const;
export const requestStatusSchema = z.enum(requestStatusValues);
export type RequestStatus = z.infer<typeof requestStatusSchema>;

export const odooSyncStatusValues = ["pending", "success", "failed", "retrying"] as const;
export const odooSyncStatusSchema = z.enum(odooSyncStatusValues);
export type OdooSyncStatus = z.infer<typeof odooSyncStatusSchema>;

export const mediaCategoryValues = [
  "image",
  "video",
  "document",
  "pdf",
  "icon",
  "logo",
  "company_profile",
  "og_image",
  "other",
  "favicon"
] as const;
export const mediaCategorySchema = z.enum(mediaCategoryValues);
export type MediaCategory = z.infer<typeof mediaCategorySchema>;

export const adminRoleKeyValues = ["super_admin", "content_editor"] as const;
export const adminRoleKeySchema = z.enum(adminRoleKeyValues);
export type AdminRoleKey = z.infer<typeof adminRoleKeySchema>;
