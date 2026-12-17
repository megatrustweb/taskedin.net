import { BadRequestException, NotFoundException } from "@nestjs/common";
import type { PageStatus, Prisma } from "@taskedin/database/client";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import { trimNullable, categoryFields } from "./collection-fields.js";
import type { FAQCategoryDto, FAQItemDto } from "./dto/content.dto.js";

function richTextHasContent(value: string | null | undefined): boolean {
  if (!value) return false;
  return (
    value
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
      .replace(/<[^>]+>/g, " ")
      .replace(/&(?:nbsp|amp|lt|gt|quot|#39);/gi, " ")
      .replace(/\s+/g, " ")
      .trim().length > 0
  );
}

/** Validate the complete bilingual answer and its single optional action before publication. */
export class FaqCollection {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  faqCategories() {
    return this.prisma.fAQCategory.findMany({
      include: { _count: { select: { items: true } } },
      orderBy: [{ ordering: "asc" }, { nameEn: "asc" }]
    });
  }

  async faqCategory(id: string) {
    const category = await this.prisma.fAQCategory.findUnique({
      where: { id },
      include: { _count: { select: { items: true } } }
    });
    if (!category) throw new NotFoundException("FAQ category was not found.");
    return category;
  }

  async createFaqCategory(dto: FAQCategoryDto, actorId?: string) {
    const result = await this.prisma.fAQCategory.create({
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
      action: "faq_category.create",
      entityType: "FAQCategory",
      entityId: result.id
    });
    return result;
  }

  async updateFaqCategory(id: string, dto: Partial<FAQCategoryDto>, actorId?: string) {
    const existing = await this.prisma.fAQCategory.findUnique({
      where: { id },
      select: { key: true }
    });
    if (!existing) throw new NotFoundException("FAQ category was not found.");
    if (dto.key !== undefined && dto.key !== existing.key) {
      throw new BadRequestException("An FAQ category key cannot be changed after creation.");
    }
    const result = await this.prisma.fAQCategory.update({
      where: { id },
      data: categoryFields(dto)
    });
    await this.audit.write({
      actorId,
      action: "faq_category.update",
      entityType: "FAQCategory",
      entityId: result.id
    });
    return result;
  }

  faqLinkPages() {
    return this.prisma.page.findMany({
      where: { status: "PUBLISHED" },
      select: {
        id: true,
        titleAr: true,
        titleEn: true,
        slugAr: true,
        slugEn: true,
        status: true
      },
      orderBy: [{ ordering: "asc" }, { titleEn: "asc" }]
    });
  }

  faqs() {
    return this.prisma.fAQItem.findMany({
      include: { category: true, relatedPage: true },
      orderBy: [{ ordering: "asc" }, { updatedAt: "desc" }]
    });
  }

  async faq(id: string) {
    const faq = await this.prisma.fAQItem.findUnique({
      where: { id },
      include: { category: true, relatedPage: true }
    });
    if (!faq) throw new NotFoundException("FAQ item was not found.");
    return faq;
  }

  async createFaq(dto: FAQItemDto, actorId?: string) {
    const categoryKey = await this.assertFaqReferences(dto);
    this.assertFaqPublication(dto);
    this.assertFaqRelatedAction(dto);
    const result = await this.prisma.fAQItem.create({
      data: {
        ...this.faqData(dto, categoryKey ?? dto.categoryKey),
        createdById: actorId
      } as Prisma.FAQItemUncheckedCreateInput,
      include: { category: true, relatedPage: true }
    });
    await this.audit.write({
      actorId,
      action: "faq.create",
      entityType: "FAQItem",
      entityId: result.id
    });
    return result;
  }

  async updateFaq(id: string, dto: Partial<FAQItemDto>, actorId?: string) {
    const existing = await this.prisma.fAQItem.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("FAQ item was not found.");
    const categoryKey = await this.assertFaqReferences(dto);
    // Only supplied fields are written, but publication depends on the final record.
    const merged = { ...existing, ...dto };
    this.assertFaqPublication(merged);
    this.assertFaqRelatedAction(merged);
    const result = await this.prisma.fAQItem.update({
      where: { id },
      data: {
        ...this.faqData(
          dto,
          dto.categoryId !== undefined ? categoryKey : (dto.categoryKey ?? undefined)
        ),
        updatedById: actorId
      },
      include: { category: true, relatedPage: true }
    });
    await this.audit.write({ actorId, action: "faq.update", entityType: "FAQItem", entityId: id });
    return result;
  }

  private faqData(
    dto: Partial<FAQItemDto>,
    categoryKey?: string | null
  ): Prisma.FAQItemUncheckedUpdateInput {
    return {
      categoryId: dto.categoryId,
      categoryKey,
      questionAr: dto.questionAr?.trim(),
      questionEn: dto.questionEn?.trim(),
      answerAr: dto.answerAr?.trim(),
      answerEn: dto.answerEn?.trim(),
      relatedLabelAr: trimNullable(dto.relatedLabelAr),
      relatedLabelEn: trimNullable(dto.relatedLabelEn),
      relatedPageId: dto.relatedPageId,
      relatedExternalLinkKey: trimNullable(dto.relatedExternalLinkKey),
      showOnHome: dto.showOnHome,
      ordering: dto.ordering,
      status: dto.status as PageStatus | undefined
    };
  }

  private async assertFaqReferences(dto: Partial<FAQItemDto>): Promise<string | null | undefined> {
    let categoryKey: string | null | undefined;
    if (dto.categoryId !== undefined) {
      if (dto.categoryId === null || dto.categoryId === "") {
        categoryKey = null;
      } else {
        const category = await this.prisma.fAQCategory.findUnique({
          where: { id: dto.categoryId },
          select: { key: true }
        });
        if (!category) throw new BadRequestException("FAQ category was not found.");
        categoryKey = category.key;
      }
    }

    if (dto.relatedPageId) {
      const page = await this.prisma.page.findUnique({
        where: { id: dto.relatedPageId },
        select: { id: true }
      });
      if (!page) throw new BadRequestException("FAQ related page was not found.");
    }

    if (dto.relatedExternalLinkKey) {
      const externalLink = await this.prisma.externalLink.findUnique({
        where: { key: dto.relatedExternalLinkKey },
        select: { id: true }
      });
      if (!externalLink) {
        throw new BadRequestException("FAQ related external-link key was not found.");
      }
    }
    return categoryKey;
  }

  private assertFaqPublication(dto: Partial<FAQItemDto>): void {
    if (dto.status !== "PUBLISHED") return;
    if (!dto.questionAr?.trim() || !dto.questionEn?.trim()) {
      throw new BadRequestException(
        "Published FAQ items require independently authored Arabic and English questions."
      );
    }
    if (!richTextHasContent(dto.answerAr) || !richTextHasContent(dto.answerEn)) {
      throw new BadRequestException(
        "Published FAQ items require complete Arabic and English answers."
      );
    }
  }

  private assertFaqRelatedAction(dto: Partial<FAQItemDto>): void {
    const hasPage = Boolean(dto.relatedPageId);
    const hasExternal = Boolean(dto.relatedExternalLinkKey?.trim());
    const hasLabelAr = Boolean(dto.relatedLabelAr?.trim());
    const hasLabelEn = Boolean(dto.relatedLabelEn?.trim());
    if (hasPage && hasExternal) {
      throw new BadRequestException(
        "An FAQ related action must use either a CMS page or an external-link key, not both."
      );
    }
    if ((hasPage || hasExternal) && (!hasLabelAr || !hasLabelEn)) {
      throw new BadRequestException(
        "An FAQ related action requires independently authored Arabic and English labels."
      );
    }
    if (!hasPage && !hasExternal && (hasLabelAr || hasLabelEn)) {
      throw new BadRequestException("FAQ related-action labels require a destination.");
    }
  }
}
