import { arMessages as rawArMessages } from "./ar";
import { enMessages } from "./en";

export { enMessages };

export type AdminMessageKey = keyof typeof enMessages;
export type AdminMessageValues = Readonly<Record<string, string | number>>;
export type AdminPluralCategory = "zero" | "one" | "two" | "few" | "many" | "other";
export type AdminPluralKey = {
  [Key in AdminMessageKey]: Key extends `${infer Base}.${AdminPluralCategory}` ? Base : never;
}[AdminMessageKey];

export const arMessages = rawArMessages satisfies Record<AdminMessageKey, string>;

export const adminPluralCategories = ["zero", "one", "two", "few", "many", "other"] as const;
export const adminPluralKeys = [
  "auth.login.errors.attemptsRemaining",
  "auth.login.errors.retryCountdown",
  "common.selection.count",
  "dashboard.attention.blogDrafts.description",
  "dashboard.attention.failedSyncs.description",
  "dashboard.attention.newRequests.description",
  "dashboard.attention.pageDrafts.description",
  "forms.requests.count",
  "media.results.count",
  "media.selection.count",
  "media.upload.fileCount",
  "media.usage.count",
  "odoo.logs.count",
  "pages.template.sectionCount",
  "popups.feedback.failedCount",
  "popups.feedback.updatedCount",
  "popups.table.seconds",
  "popups.target.selectedCount",
  "popups.validation.issueCount",
  "pageBuilder.clipboard.copied",
  "pageBuilder.blocks.pageCount",
  "pageBuilder.blocks.templateCount",
  "pageBuilder.composition.blocksAvailable",
  "pageBuilder.composition.sectionsInComposition",
  "pageBuilder.composition.subtitle",
  "pageBuilder.templates.bulk.activated",
  "pageBuilder.templates.bulk.archived",
  "pageBuilder.templates.bulk.failed",
  "pageBuilder.templates.pageCount",
  "pageBuilder.templates.sectionCount"
] as const satisfies readonly AdminPluralKey[];

export const adminMessageCatalogues = {
  en: enMessages,
  ar: arMessages
} as const;
