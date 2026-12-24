import { z } from "zod";

const text = z
  .string()
  .trim()
  .regex(/^[^<>]*$/u);
const heading = text.min(1).max(160);
const message = text.min(1).max(800);
const shortLabel = text.max(64);

// The timer is informational. Passing the estimate never changes maintenance mode.
export const maintenanceBlockSchema = z
  .strictObject({
    version: z.literal(1),
    eyebrowAr: shortLabel,
    eyebrowEn: shortLabel,
    titleAr: heading,
    titleEn: heading,
    descriptionAr: message,
    descriptionEn: message,
    showRetry: z.boolean(),
    retryLabelAr: shortLabel,
    retryLabelEn: shortLabel,
    showCountdown: z.boolean(),
    returnAt: z.iso.datetime({ precision: 3 }).max(24).nullable()
  })
  .refine((value) => !value.showRetry || !!value.retryLabelAr, { path: ["retryLabelAr"] })
  .refine((value) => !value.showRetry || !!value.retryLabelEn, { path: ["retryLabelEn"] })
  .refine((value) => !value.showCountdown || !!value.returnAt, { path: ["returnAt"] });

export type MaintenanceBlockConfig = z.infer<typeof maintenanceBlockSchema>;

export const defaultMaintenanceBlock: MaintenanceBlockConfig = {
  version: 1,
  eyebrowAr: "صيانة الموقع",
  eyebrowEn: "Scheduled maintenance",
  titleAr: "نعود إليكم قريبًا",
  titleEn: "We’ll be back soon",
  descriptionAr: "نجري بعض التحديثات على الموقع. شكرًا لصبرك، يُرجى المحاولة مرة أخرى بعد قليل.",
  descriptionEn:
    "We’re updating the website. Thanks for your patience. Please check back in a little while.",
  showRetry: true,
  retryLabelAr: "إعادة المحاولة",
  retryLabelEn: "Try again",
  showCountdown: false,
  returnAt: null
};
