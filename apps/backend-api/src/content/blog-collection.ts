import { BadRequestException, NotFoundException } from "@nestjs/common";
import type { PageStatus, Prisma } from "@taskedin/database/client";
import type { AuditService } from "../audit/audit.service.js";
import type { PrismaService } from "../database/prisma.service.js";
import { trimNullable } from "./collection-fields.js";
import type { BlogCategoryDto, BlogPostDto, BlogTagDto } from "./dto/content.dto.js";

/** Manage taxonomy and standalone articles. Page-backed articles use the Pages editor. */
export class BlogCollection {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService
  ) {}

  blogCategories() {
    return this.prisma.blogCategory.findMany({
      include: { _count: { select: { posts: true } } },
      orderBy: [{ ordering: "asc" }, { nameEn: "asc" }, { id: "asc" }]
    });
  }

  blogCategory(id: string) {
    return this.prisma.blogCategory.findUnique({ where: { id } });
  }

  async createBlogCategory(dto: BlogCategoryDto, actorId?: string) {
    const result = await this.prisma.blogCategory.create({ data: dto });
    await this.audit.write({
      actorId,
      action: "blog_category.create",
      entityType: "BlogCategory",
      entityId: result.id
    });
    return result;
  }

  async updateBlogCategory(id: string, dto: Partial<BlogCategoryDto>, actorId?: string) {
    const result = await this.prisma.blogCategory.update({ where: { id }, data: dto });
    await this.audit.write({
      actorId,
      action: "blog_category.update",
      entityType: "BlogCategory",
      entityId: id
    });
    return result;
  }

  blogTags() {
    return this.prisma.blogTag.findMany({
      include: { _count: { select: { posts: true } } },
      orderBy: [{ ordering: "asc" }, { nameEn: "asc" }, { id: "asc" }]
    });
  }

  blogTag(id: string) {
    return this.prisma.blogTag.findUnique({ where: { id } });
  }

  async createBlogTag(dto: BlogTagDto, actorId?: string) {
    const result = await this.prisma.blogTag.create({ data: dto });
    await this.audit.write({
      actorId,
      action: "blog_tag.create",
      entityType: "BlogTag",
      entityId: result.id
    });
    return result;
  }

  async updateBlogTag(id: string, dto: Partial<BlogTagDto>, actorId?: string) {
    const result = await this.prisma.blogTag.update({ where: { id }, data: dto });
    await this.audit.write({
      actorId,
      action: "blog_tag.update",
      entityType: "BlogTag",
      entityId: id
    });
    return result;
  }

  blogPosts() {
    return this.prisma.blogPost.findMany({
      include: { category: true, tags: { include: { tag: true } }, page: true },
      orderBy: { updatedAt: "desc" }
    });
  }

  blogPost(id: string) {
    return this.prisma.blogPost.findUnique({
      where: { id },
      include: { category: true, tags: { include: { tag: true } }, page: true }
    });
  }

  async createBlogPost(dto: BlogPostDto, actorId?: string) {
    if (dto.pageId) {
      throw new BadRequestException("Create page-backed articles from the Blogs editor.");
    }
    const result = await this.prisma.blogPost.create({
      data: this.blogPostData(dto, actorId) as Prisma.BlogPostUncheckedCreateInput
    });
    if (dto.tagIds?.length) {
      await this.setBlogPostTags(result.id, dto.tagIds);
    }
    await this.audit.write({
      actorId,
      action: "blog_post.create",
      entityType: "BlogPost",
      entityId: result.id
    });
    return this.blogPost(result.id);
  }

  async updateBlogPost(id: string, dto: Partial<BlogPostDto>, actorId?: string) {
    if (dto.pageId) {
      throw new BadRequestException("Use the Blogs editor for page-backed articles.");
    }
    await this.prisma.$transaction(async (tx) => {
      const post = await tx.blogPost.findUnique({ where: { id }, select: { pageId: true } });
      if (!post) throw new NotFoundException("Blog post not found.");
      if (post.pageId)
        throw new BadRequestException("Use the Blogs editor for page-backed articles.");
      const update = await tx.blogPost.updateMany({
        where: { id, pageId: null },
        data: this.blogPostData(dto, actorId)
      });
      if (update.count !== 1)
        throw new BadRequestException("Use the Blogs editor for page-backed articles.");
      if (dto.tagIds) {
        await tx.blogPostTag.deleteMany({ where: { blogPostId: id } });
        await tx.blogPostTag.createMany({
          data: [...new Set(dto.tagIds)].map((tagId) => ({ blogPostId: id, tagId })),
          skipDuplicates: true
        });
      }
      await this.audit.write(
        { actorId, action: "blog_post.update", entityType: "BlogPost", entityId: id },
        tx
      );
    });
    return this.blogPost(id);
  }

  private blogPostData(
    dto: Partial<BlogPostDto>,
    actorId?: string
  ): Prisma.BlogPostUncheckedUpdateInput {
    return {
      pageId: dto.pageId,
      categoryId: dto.categoryId,
      titleAr: dto.titleAr,
      titleEn: dto.titleEn,
      slugAr: dto.slugAr,
      slugEn: dto.slugEn,
      excerptAr: dto.excerptAr,
      excerptEn: dto.excerptEn,
      ctaLabelAr: trimNullable(dto.ctaLabelAr),
      ctaLabelEn: trimNullable(dto.ctaLabelEn),
      contentAr: dto.contentAr,
      contentEn: dto.contentEn,
      authorNameAr: dto.authorNameAr,
      authorNameEn: dto.authorNameEn,
      readingTimeMinutesAr: dto.readingTimeMinutesAr,
      readingTimeMinutesEn: dto.readingTimeMinutesEn,
      coverMediaId: dto.coverMediaId,
      isFeatured: dto.isFeatured,
      featuredOrder: dto.featuredOrder,
      status: dto.status as PageStatus | undefined,
      publishedAt: dto.publishedAt ? new Date(dto.publishedAt) : undefined,
      scheduledAt: dto.scheduledAt ? new Date(dto.scheduledAt) : undefined,
      canonicalUrlAr: dto.canonicalUrlAr,
      canonicalUrlEn: dto.canonicalUrlEn,
      indexable: dto.indexable,
      updatedById: actorId,
      createdById: actorId
    };
  }

  private async setBlogPostTags(blogPostId: string, tagIds: string[]): Promise<void> {
    await this.prisma.blogPostTag.deleteMany({ where: { blogPostId } });
    await this.prisma.blogPostTag.createMany({
      data: tagIds.map((tagId) => ({ blogPostId, tagId })),
      skipDuplicates: true
    });
  }
}
