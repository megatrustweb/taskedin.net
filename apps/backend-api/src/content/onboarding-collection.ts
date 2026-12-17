import { BadRequestException, NotFoundException } from "@nestjs/common";
import type { PageStatus, Prisma } from "@taskedin/database/client";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import { trimNullable, categoryFields } from "./collection-fields.js";
import { publicOnboardingVideoUrlSchema } from "@taskedin/shared-types-validation";
import type { OnboardingCategoryDto, OnboardingVideoDto } from "./dto/content.dto.js";

/** Check media references and keep featured-video changes inside the same transaction. */
export class OnboardingCollection {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  onboardingCategories() {
    return this.prisma.onboardingCategory.findMany({
      include: { _count: { select: { videos: true } } },
      orderBy: [{ ordering: "asc" }, { nameEn: "asc" }]
    });
  }

  async onboardingCategory(id: string) {
    const category = await this.prisma.onboardingCategory.findUnique({
      where: { id },
      include: { _count: { select: { videos: true } } }
    });
    if (!category) throw new NotFoundException("Onboarding category was not found.");
    return category;
  }

  async createOnboardingCategory(dto: OnboardingCategoryDto, actorId?: string) {
    const result = await this.prisma.onboardingCategory.create({
      data: {
        key: dto.key,
        nameAr: dto.nameAr.trim(),
        nameEn: dto.nameEn.trim(),
        ordering: dto.ordering,
        isActive: dto.isActive
      }
    });
    await this.audit.write({
      actorId,
      action: "onboarding_category.create",
      entityType: "OnboardingCategory",
      entityId: result.id
    });
    return result;
  }

  async updateOnboardingCategory(
    id: string,
    dto: Partial<OnboardingCategoryDto>,
    actorId?: string
  ) {
    const existing = await this.prisma.onboardingCategory.findUnique({
      where: { id },
      select: { key: true }
    });
    if (!existing) throw new NotFoundException("Onboarding category was not found.");
    if (dto.key !== undefined && dto.key !== existing.key) {
      throw new BadRequestException("An onboarding category key cannot be changed after creation.");
    }
    const result = await this.prisma.onboardingCategory.update({
      where: { id },
      data: categoryFields(dto)
    });
    await this.audit.write({
      actorId,
      action: "onboarding_category.update",
      entityType: "OnboardingCategory",
      entityId: result.id
    });
    return result;
  }

  onboardingVideos() {
    return this.prisma.onboardingVideo.findMany({
      include: { category: true },
      orderBy: [{ ordering: "asc" }, { updatedAt: "desc" }]
    });
  }

  async onboardingVideo(id: string) {
    const video = await this.prisma.onboardingVideo.findUnique({
      where: { id },
      include: { category: true }
    });
    if (!video) throw new NotFoundException("Onboarding video was not found.");
    return video;
  }

  async createOnboardingVideo(dto: OnboardingVideoDto, actorId?: string) {
    await this.assertOnboardingReferences(dto);
    this.assertOnboardingVideoUrl(dto.videoSourceUrl);
    const result = await this.prisma.$transaction(async (transaction) => {
      if (dto.isFeatured) {
        await transaction.onboardingVideo.updateMany({ data: { isFeatured: false } });
      }
      return transaction.onboardingVideo.create({
        data: {
          categoryId: dto.categoryId,
          titleAr: dto.titleAr.trim(),
          titleEn: dto.titleEn.trim(),
          descriptionAr: dto.descriptionAr?.trim(),
          descriptionEn: dto.descriptionEn?.trim(),
          ctaLabelAr: trimNullable(dto.ctaLabelAr),
          ctaLabelEn: trimNullable(dto.ctaLabelEn),
          videoSourceUrl: dto.videoSourceUrl?.trim(),
          uploadedMediaId: dto.uploadedMediaId,
          thumbnailMediaId: dto.thumbnailMediaId,
          durationSeconds: dto.durationSeconds,
          isFeatured: dto.isFeatured,
          ordering: dto.ordering,
          status: dto.status as PageStatus | undefined,
          createdById: actorId
        },
        include: { category: true }
      });
    });
    await this.audit.write({
      actorId,
      action: "onboarding_video.create",
      entityType: "OnboardingVideo",
      entityId: result.id
    });
    return result;
  }

  async updateOnboardingVideo(id: string, dto: Partial<OnboardingVideoDto>, actorId?: string) {
    const existing = await this.prisma.onboardingVideo.findUnique({
      where: { id },
      select: { id: true }
    });
    if (!existing) throw new NotFoundException("Onboarding video was not found.");
    await this.assertOnboardingReferences(dto);
    this.assertOnboardingVideoUrl(dto.videoSourceUrl);
    const result = await this.prisma.$transaction(async (transaction) => {
      if (dto.isFeatured) {
        await transaction.onboardingVideo.updateMany({
          where: { id: { not: id } },
          data: { isFeatured: false }
        });
      }
      return transaction.onboardingVideo.update({
        where: { id },
        data: { ...this.onboardingVideoData(dto), updatedById: actorId },
        include: { category: true }
      });
    });
    await this.audit.write({
      actorId,
      action: "onboarding_video.update",
      entityType: "OnboardingVideo",
      entityId: id
    });
    return result;
  }

  private onboardingVideoData(
    dto: Partial<OnboardingVideoDto>
  ): Prisma.OnboardingVideoUncheckedUpdateInput {
    return {
      categoryId: dto.categoryId,
      titleAr: dto.titleAr?.trim(),
      titleEn: dto.titleEn?.trim(),
      descriptionAr: dto.descriptionAr?.trim(),
      descriptionEn: dto.descriptionEn?.trim(),
      ctaLabelAr: trimNullable(dto.ctaLabelAr),
      ctaLabelEn: trimNullable(dto.ctaLabelEn),
      videoSourceUrl: dto.videoSourceUrl?.trim(),
      uploadedMediaId: dto.uploadedMediaId,
      thumbnailMediaId: dto.thumbnailMediaId,
      durationSeconds: dto.durationSeconds,
      isFeatured: dto.isFeatured,
      ordering: dto.ordering,
      status: dto.status as PageStatus | undefined
    };
  }

  private assertOnboardingVideoUrl(videoSourceUrl?: string): void {
    if (videoSourceUrl === undefined) return;
    const parsed = publicOnboardingVideoUrlSchema.safeParse(videoSourceUrl.trim());
    if (!parsed.success) {
      throw new BadRequestException("Onboarding video links must be valid HTTPS URLs.");
    }
  }

  private async assertOnboardingReferences(dto: Partial<OnboardingVideoDto>): Promise<void> {
    if (dto.categoryId) {
      const category = await this.prisma.onboardingCategory.findUnique({
        where: { id: dto.categoryId },
        select: { id: true }
      });
      if (!category) throw new BadRequestException("Onboarding category was not found.");
    }

    const mediaIds = [dto.uploadedMediaId, dto.thumbnailMediaId].filter(
      (mediaId): mediaId is string => Boolean(mediaId)
    );
    if (!mediaIds.length) return;
    const media = await this.prisma.mediaFile.findMany({
      where: { id: { in: [...new Set(mediaIds)] }, deletedAt: null },
      select: { id: true, category: true, mimeType: true }
    });
    const mediaById = new Map(media.map((item) => [item.id, item]));
    if (dto.uploadedMediaId) {
      const uploaded = mediaById.get(dto.uploadedMediaId);
      if (!uploaded || uploaded.category !== "VIDEO" || !uploaded.mimeType.startsWith("video/")) {
        throw new BadRequestException("Uploaded onboarding media must be a valid video.");
      }
    }
    if (dto.thumbnailMediaId) {
      const thumbnail = mediaById.get(dto.thumbnailMediaId);
      if (
        !thumbnail ||
        !["IMAGE", "OG_IMAGE"].includes(thumbnail.category) ||
        !thumbnail.mimeType.startsWith("image/")
      ) {
        throw new BadRequestException("Onboarding thumbnails must be valid public images.");
      }
    }
  }
}
