import { BadRequestException, ConflictException, Inject, Injectable } from "@nestjs/common";
import { adminSiteSettings, nextSettingsTimestamp, sitePatch } from "./site-settings.js";
import { validateBranding } from "./branding-validation.js";
import { landingPath } from "./landing-page.js";
import {
  managedLinkSchema,
  publicHeaderConfigSchema,
  publicThemeConfigSchema
} from "@taskedin/shared-types-validation";
import { PrismaService } from "../database/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { structureConflict, structureTransaction } from "../site-structure/structure-write.js";
import {
  PUBLIC_BOOTSTRAP_CACHE_KEY,
  PublicReadCacheService
} from "../common/cache/public-read-cache.service.js";
import type {
  CreateExternalLinkDto,
  UpdateBrandingSettingsDto,
  UpdateExternalLinkDto,
  UpdateSiteSettingsDto
} from "./dto/settings.dto.js";

@Injectable()
export class SettingsService {
  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(AuditService)
    private readonly audit: AuditService,
    @Inject(PublicReadCacheService)
    private readonly publicReadCache: PublicReadCacheService
  ) {}

  async site() {
    const row = await this.prisma.siteSettings.upsert({
      where: { singletonKey: "site" },
      update: {},
      create: { singletonKey: "site", defaultLanguage: "AR" }
    });
    return adminSiteSettings(row);
  }

  async updateSite(dto: UpdateSiteSettingsDto, actorId?: string) {
    const result = await structureTransaction(this.prisma, async (tx) => {
      const row = await tx.siteSettings.upsert({
        where: { singletonKey: "site" },
        update: {},
        create: { singletonKey: "site", defaultLanguage: "AR" }
      });
      const expected = dto.expectedUpdatedAt;
      if (
        !expected &&
        [
          dto.landingPageId,
          dto.maintenanceBlock,
          dto.analyticsEvents,
          dto.siteUrl,
          dto.adminUrl,
          dto.apiUrl
        ].some((value) => value !== undefined)
      )
        throw new BadRequestException("Reload current settings first.");
      const patch = sitePatch(dto, row);
      if (dto.landingPageId != null || dto.defaultLanguage !== undefined) {
        const selected =
          dto.landingPageId === undefined
            ? adminSiteSettings(row).landingPageId
            : dto.landingPageId;
        const language = dto.defaultLanguage ?? (row.defaultLanguage === "EN" ? "en" : "ar");
        if (
          selected &&
          (dto.landingPageId != null || row.defaultLanguage !== language.toUpperCase())
        ) {
          for (const locale of ["ar", "en"] as const) {
            if (!(await landingPath(tx, selected, locale, language))) {
              throw new BadRequestException({
                code: "LANDING_PAGE_UNAVAILABLE",
                message: "Choose a published page available in both languages."
              });
            }
          }
        }
      }
      const saved = (
        await tx.siteSettings.updateManyAndReturn({
          where: { id: row.id, updatedAt: expected ? new Date(expected) : row.updatedAt },
          data: {
            ...patch,
            updatedById: actorId,
            ...(expected && { updatedAt: nextSettingsTimestamp(expected) })
          }
        })
      )[0];
      if (!saved) structureConflict();
      await this.audit.write(
        { actorId, action: "settings.site.update", entityType: "SiteSettings", entityId: saved.id },
        tx
      );
      return saved;
    });
    this.publicReadCache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return adminSiteSettings(result);
  }

  branding() {
    return this.prisma.brandingSettings.upsert({
      where: { singletonKey: "brand" },
      update: {},
      create: { singletonKey: "brand", brandNameEn: "Taskedin" }
    });
  }

  async updateBranding(dto: UpdateBrandingSettingsDto, actorId?: string) {
    const {
      expectedUpdatedAt,
      themeConfig,
      headerConfig,
      useLocalizedDescriptions,
      ...brandingFields
    } = dto;
    if (useLocalizedDescriptions && !expectedUpdatedAt)
      throw new BadRequestException("Reload current branding first.");
    const normalizedTheme =
      themeConfig === undefined
        ? undefined
        : this.parsePublicConfig(
            publicThemeConfigSchema,
            themeConfig,
            "Invalid public theme configuration."
          );
    const normalizedHeader =
      headerConfig === undefined
        ? undefined
        : this.parsePublicConfig(
            publicHeaderConfigSchema,
            headerConfig,
            "Invalid public header configuration."
          );
    const presentationFields = {
      ...(useLocalizedDescriptions && {
        defaultSeoDescription: null,
        footerDescriptionAr: null,
        footerDescriptionEn: null
      }),
      ...(normalizedTheme === undefined ? {} : { themeConfig: normalizedTheme }),
      ...(normalizedHeader === undefined ? {} : { headerConfig: normalizedHeader })
    };
    const brandingData = { ...brandingFields, ...presentationFields, updatedById: actorId };
    const expected = expectedUpdatedAt === undefined ? undefined : new Date(expectedUpdatedAt);
    const result = await structureTransaction(this.prisma, async (tx) => {
      await validateBranding(tx, brandingFields);
      const saved = expected
        ? (
            await tx.brandingSettings.updateManyAndReturn({
              where: { singletonKey: "brand", updatedAt: expected },
              // Keep the token distinct even if two edits land in the same millisecond.
              data: {
                ...brandingData,
                updatedAt: new Date(Math.max(Date.now(), expected.getTime() + 1))
              }
            })
          )[0]
        : await tx.brandingSettings.upsert({
            where: { singletonKey: "brand" },
            update: brandingData,
            create: { singletonKey: "brand", ...brandingData }
          });
      if (!saved) structureConflict();
      await this.audit.write(
        {
          actorId,
          action: "settings.branding.update",
          entityType: "BrandingSettings",
          entityId: saved.id
        },
        tx
      );
      return saved;
    });
    this.publicReadCache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  externalLinks() {
    return this.prisma.externalLink.findMany({ orderBy: { ordering: "asc" } });
  }

  async createExternalLink(dto: CreateExternalLinkDto, actorId?: string) {
    const data = this.parsePublicConfig(managedLinkSchema, dto, "Invalid managed destination.");
    const result = await structureTransaction(this.prisma, async (tx) => {
      const saved = await tx.externalLink
        .create({
          data: { ...data, createdById: actorId, updatedById: actorId }
        })
        .catch((error: unknown) => {
          if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
            throw new ConflictException({
              code: "LINK_KEY_TAKEN",
              message: "This key is already in use."
            });
          }
          throw error;
        });
      await this.audit.write(
        {
          actorId,
          action: "external_links.create",
          entityType: "ExternalLink",
          entityId: saved.id
        },
        tx
      );
      return saved;
    });
    this.publicReadCache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  async updateExternalLink(id: string, dto: UpdateExternalLinkDto, actorId?: string) {
    const { expectedUpdatedAt, ...fields } = dto;
    const data = this.parsePublicConfig(managedLinkSchema, fields, "Invalid managed destination.");
    const result = await structureTransaction(this.prisma, async (tx) => {
      // Keys are referenced by block snapshots. Relabel or redirect the existing key in place.
      const previous = await tx.externalLink.findUnique({ where: { id } });
      if (!previous || previous.key !== data.key) structureConflict();
      if (
        (data.status ?? previous.status) === "ACTIVE" &&
        !(data.url === undefined ? previous.url : data.url)
      )
        throw new BadRequestException("An active destination needs a URL.");
      const saved = (
        await tx.externalLink.updateManyAndReturn({
          where: {
            id,
            updatedAt: expectedUpdatedAt ? new Date(expectedUpdatedAt) : previous.updatedAt
          },
          data: {
            ...data,
            updatedById: actorId,
            ...(expectedUpdatedAt && { updatedAt: nextSettingsTimestamp(expectedUpdatedAt) })
          }
        })
      )[0];
      if (!saved) structureConflict();
      await this.audit.write(
        {
          actorId,
          action: data.status === "ARCHIVED" ? "external_links.archive" : "external_links.update",
          entityType: "ExternalLink",
          entityId: id
        },
        tx
      );
      return saved;
    });
    this.publicReadCache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  async disableExternalLink(id: string, actorId?: string) {
    const result = await structureTransaction(this.prisma, async (tx) => {
      const saved = await tx.externalLink.update({
        where: { id },
        data: { status: "ARCHIVED", updatedById: actorId }
      });
      await this.audit.write(
        { actorId, action: "external_links.archive", entityType: "ExternalLink", entityId: id },
        tx
      );
      return saved;
    });
    this.publicReadCache.invalidate(PUBLIC_BOOTSTRAP_CACHE_KEY);
    return result;
  }

  private parsePublicConfig<T>(
    schema: { safeParse(input: unknown): { success: true; data: T } | { success: false } },
    input: unknown,
    message: string
  ): T {
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      throw new BadRequestException(message);
    }
    return parsed.data;
  }
}
