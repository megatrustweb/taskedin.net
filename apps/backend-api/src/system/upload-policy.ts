import { BadRequestException, ConflictException, Inject, Injectable } from "@nestjs/common";
import { z } from "zod";
import { allowedMediaPolicies } from "../media/media-formats.js";
import sharp from "sharp";
import { PrismaService } from "../database/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import type { UploadedTempMediaFile } from "../media/media-upload-temp.js";

export const ceilings = { images: 25, svg: 5, documents: 50, videos: 100 };
export const formatsFor = (kind: keyof typeof ceilings) =>
  [...allowedMediaPolicies.entries()]
    .filter(([mime]) => category(mime) === kind)
    .map(([, rule]) => rule.extension);
function category(mime: string) {
  return mime === "image/svg+xml"
    ? "svg"
    : mime.startsWith("image/")
      ? "images"
      : mime.startsWith("video/")
        ? "videos"
        : "documents";
}
const rule = (type: keyof typeof ceilings) =>
  z
    .strictObject({
      enabled: z.boolean(),
      mb: z.number().int().min(1).max(ceilings[type]),
      blocked: z.array(z.string().max(12)).max(40).optional()
    })
    .refine((value) => {
      const supported = formatsFor(type),
        blocked = value.blocked ?? [];
      return (
        blocked.every((ext) => supported.includes(ext)) &&
        new Set(blocked).size === blocked.length &&
        (!value.enabled || blocked.length < supported.length)
      );
    });
export const uploadRules = z.strictObject({
  images: rule("images"),
  svg: rule("svg"),
  documents: rule("documents"),
  videos: rule("videos"),
  optimization: z.strictObject({
    format: z.enum(["original", "webp", "avif"]),
    quality: z.number().int().min(35).max(100),
    maxSide: z.number().int().min(320).max(8192)
  })
});
const update = z.strictObject({ version: z.number().int().min(0), rules: uploadRules });
export type Rules = z.infer<typeof uploadRules>;
const fallback: Rules = {
  images: { enabled: true, mb: 25 },
  svg: { enabled: true, mb: 5 },
  documents: { enabled: true, mb: 50 },
  videos: { enabled: true, mb: 100 },
  optimization: { format: "original", quality: 85, maxSide: 2560 }
};
export function checkUpload(rules: Rules, mime: string, length: number) {
  const key = category(mime);
  const item = rules[key];
  if (!item.enabled || item.blocked?.includes(allowedMediaPolicies.get(mime)?.extension ?? ""))
    throw new BadRequestException("This file type is disabled by the upload policy.");
  if (length > item.mb * 1024 * 1024)
    throw new BadRequestException("This file exceeds the configured upload limit.");
}

@Injectable()
export class UploadPolicyService {
  constructor(
    @Inject(PrismaService) private readonly db: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}
  async read() {
    const row = await this.db.systemUploadPolicy.findUnique({ where: { id: "default" } });
    return {
      version: row?.version ?? 0,
      scanner: Boolean(process.env.TASKEDIN_CLAMSCAN_PATH),
      formats: Object.fromEntries(
        (Object.keys(ceilings) as (keyof typeof ceilings)[]).map((key) => [key, formatsFor(key)])
      ),
      rules: row ? uploadRules.parse(row.rules) : fallback,
      ceilings
    };
  }
  async save(body: unknown, actorId: string) {
    const result = update.safeParse(body);
    if (!result.success) throw new BadRequestException("Invalid upload settings.");
    const { version, rules } = result.data;
    if (rules.images.enabled && rules.images.blocked?.includes("." + rules.optimization.format))
      throw new BadRequestException("The optimization format must be allowed.");
    const conflict = () =>
      new ConflictException("Upload settings changed. Refresh before editing.");
    await this.db.$transaction(async (tx) => {
      const changed =
        version === 0
          ? await tx.systemUploadPolicy.createMany({
              data: [{ id: "default", rules }],
              skipDuplicates: true
            })
          : await tx.systemUploadPolicy.updateMany({
              where: { id: "default", version },
              data: { rules, version: { increment: 1 } }
            });
      if (!changed.count) throw conflict();
      await this.audit.write(
        {
          action: "system.uploads.update",
          entityType: "SystemUploadPolicy",
          entityId: "default",
          actorId,
          metadata: { version: version + 1, rules }
        },
        tx
      );
    });
    return { version: version + 1, rules, ceilings };
  }
  async check(mime: string, size: number) {
    const { rules } = await this.read();
    checkUpload(rules, mime, size);
    return rules;
  }
}

export async function optimizeUpload(file: UploadedTempMediaFile, rules?: Rules) {
  const config = rules?.optimization;
  if (
    !rules ||
    !config ||
    config.format === "original" ||
    !["image/png", "image/jpeg", "image/webp"].includes(file.mimetype)
  )
    return null;
  try {
    const source = sharp(file.path, { limitInputPixels: 40000000, failOn: "warning" });
    const metadata = await source.metadata();
    if ((metadata.pages ?? 1) > 1) return null;
    const { data, info } = await source
      .rotate()
      .resize({
        width: config.maxSide,
        height: config.maxSide,
        fit: "inside",
        withoutEnlargement: true
      })
      .toFormat(config.format, { quality: config.quality })
      .timeout({ seconds: 12 })
      .toBuffer({ resolveWithObject: true });
    checkUpload(rules, "image/" + config.format, data.byteLength);
    return {
      bytes: data,
      width: info.width,
      height: info.height,
      mime: "image/" + config.format,
      extension: "." + config.format
    };
  } catch {
    throw new BadRequestException("The image could not be optimized within the upload policy.");
  }
}
