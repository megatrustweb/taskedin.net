import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { AuditService } from "../audit/audit.service.js";
import { PrismaService } from "../database/prisma.service.js";
import {
  deleteUnusedEditorialTaxonomy,
  editorialTaxonomyDependencies,
  type EditorialTaxonomyKind
} from "./editorial-taxonomy.js";
import { writeFeatureCategory } from "./feature-category-write.js";
import { mediaSelect, projectPublicMedia } from "../public/public-media.js";
import { featureCardData } from "./feature-card-details.js";
import type {
  BlogCategoryDto,
  BlogPostDto,
  BlogTagDto,
  FAQCategoryDto,
  FAQItemDto,
  FeatureCategoryDto,
  UpdateFeatureCategoryDto,
  FeatureDto,
  OnboardingCategoryDto,
  OnboardingVideoDto
} from "./dto/content.dto.js";
import { BlogCollection } from "./blog-collection.js";
import { FaqCollection } from "./faq-collection.js";
import { OnboardingCollection } from "./onboarding-collection.js";

/** Keep the controller contract stable while each collection owns its validation and writes. */
@Injectable()
export class ContentService {
  private readonly articles: BlogCollection;
  private readonly questions: FaqCollection;
  private readonly tutorials: OnboardingCollection;

  constructor(
    @Inject(PrismaService)
    private readonly prisma: PrismaService,
    @Inject(AuditService)
    private readonly audit: AuditService
  ) {
    this.articles = new BlogCollection(prisma, audit);
    this.questions = new FaqCollection(prisma, audit);
    this.tutorials = new OnboardingCollection(prisma, audit);
  }

  features() {
    return this.prisma.feature.findMany({
      include: {
        category: true,
        page: { include: { sourceTemplate: true } }
      },
      orderBy: [{ page: { ordering: "asc" } }, { createdAt: "asc" }]
    });
  }

  async feature(pageId: string) {
    const feature = await this.prisma.feature.findUnique({
      where: { pageId },
      include: {
        category: true,
        page: { include: { sourceTemplate: true } }
      }
    });
    if (!feature) throw new NotFoundException("Feature metadata was not found.");
    return feature;
  }

  async upsertFeature(pageId: string, dto: FeatureDto, actorId?: string) {
    const [page, category] = await Promise.all([
      this.prisma.page.findUnique({
        where: { id: pageId },
        select: { id: true, purpose: true }
      }),
      dto.categoryId === null
        ? null
        : this.prisma.featureCategory.findUnique({
            where: { id: dto.categoryId },
            select: { id: true }
          })
    ]);

    if (!page) throw new NotFoundException("Feature detail page was not found.");
    if (page.purpose !== "FEATURE_DETAIL") {
      throw new BadRequestException(
        "Feature metadata can only be assigned to Feature Detail Pages."
      );
    }
    if (dto.categoryId !== null && !category)
      throw new BadRequestException("Feature category was not found.");

    const details = await featureCardData(this.prisma, dto);
    const result = await this.prisma.feature.upsert({
      where: { pageId },
      create: {
        pageId,
        categoryId: dto.categoryId,
        ...details
      },
      update: {
        categoryId: dto.categoryId,
        ...details
      },
      include: {
        category: true,
        page: { include: { sourceTemplate: true } }
      }
    });
    await this.audit.write({
      actorId,
      action: "feature.upsert",
      entityType: "Feature",
      entityId: result.id
    });
    return result;
  }

  async featureCategories() {
    const categories = await this.prisma.featureCategory.findMany({
      include: {
        _count: { select: { features: true } },
        image: { select: mediaSelect() },
        icon: { select: mediaSelect() }
      },
      orderBy: [{ ordering: "asc" }, { nameEn: "asc" }, { id: "asc" }]
    });
    return categories.map(({ image, icon, ...category }) => ({
      ...category,
      previewMedia: projectPublicMedia(
        [category.imageMediaId, category.iconMediaId].filter((id): id is string => !!id),
        [image, icon]
      )
    }));
  }

  featureCategory(id: string) {
    return this.prisma.featureCategory.findUnique({ where: { id } });
  }

  createFeatureCategory(dto: FeatureCategoryDto, actorId?: string) {
    return writeFeatureCategory(this.prisma, this.audit, { data: dto }, actorId);
  }

  updateFeatureCategory(id: string, dto: UpdateFeatureCategoryDto, actorId?: string) {
    return writeFeatureCategory(this.prisma, this.audit, { id, data: dto }, actorId);
  }

  deleteEditorialTaxonomy(kind: EditorialTaxonomyKind, id: string, actorId?: string) {
    return deleteUnusedEditorialTaxonomy(this.prisma, this.audit, kind, id, actorId);
  }

  editorialTaxonomyDependencies(kind: EditorialTaxonomyKind, id: string) {
    return editorialTaxonomyDependencies(this.prisma, kind, id);
  }

  blogCategories() {
    return this.articles.blogCategories();
  }

  blogCategory(id: string) {
    return this.articles.blogCategory(id);
  }

  createBlogCategory(dto: BlogCategoryDto, actorId?: string) {
    return this.articles.createBlogCategory(dto, actorId);
  }

  updateBlogCategory(id: string, dto: Partial<BlogCategoryDto>, actorId?: string) {
    return this.articles.updateBlogCategory(id, dto, actorId);
  }

  blogTags() {
    return this.articles.blogTags();
  }

  blogTag(id: string) {
    return this.articles.blogTag(id);
  }

  createBlogTag(dto: BlogTagDto, actorId?: string) {
    return this.articles.createBlogTag(dto, actorId);
  }

  updateBlogTag(id: string, dto: Partial<BlogTagDto>, actorId?: string) {
    return this.articles.updateBlogTag(id, dto, actorId);
  }

  blogPosts() {
    return this.articles.blogPosts();
  }

  blogPost(id: string) {
    return this.articles.blogPost(id);
  }

  createBlogPost(dto: BlogPostDto, actorId?: string) {
    return this.articles.createBlogPost(dto, actorId);
  }

  updateBlogPost(id: string, dto: Partial<BlogPostDto>, actorId?: string) {
    return this.articles.updateBlogPost(id, dto, actorId);
  }

  faqCategories() {
    return this.questions.faqCategories();
  }

  faqCategory(id: string) {
    return this.questions.faqCategory(id);
  }

  createFaqCategory(dto: FAQCategoryDto, actorId?: string) {
    return this.questions.createFaqCategory(dto, actorId);
  }

  updateFaqCategory(id: string, dto: Partial<FAQCategoryDto>, actorId?: string) {
    return this.questions.updateFaqCategory(id, dto, actorId);
  }

  faqLinkPages() {
    return this.questions.faqLinkPages();
  }

  faqs() {
    return this.questions.faqs();
  }

  faq(id: string) {
    return this.questions.faq(id);
  }

  createFaq(dto: FAQItemDto, actorId?: string) {
    return this.questions.createFaq(dto, actorId);
  }

  updateFaq(id: string, dto: Partial<FAQItemDto>, actorId?: string) {
    return this.questions.updateFaq(id, dto, actorId);
  }

  onboardingCategories() {
    return this.tutorials.onboardingCategories();
  }

  onboardingCategory(id: string) {
    return this.tutorials.onboardingCategory(id);
  }

  createOnboardingCategory(dto: OnboardingCategoryDto, actorId?: string) {
    return this.tutorials.createOnboardingCategory(dto, actorId);
  }

  updateOnboardingCategory(id: string, dto: Partial<OnboardingCategoryDto>, actorId?: string) {
    return this.tutorials.updateOnboardingCategory(id, dto, actorId);
  }

  onboardingVideos() {
    return this.tutorials.onboardingVideos();
  }

  onboardingVideo(id: string) {
    return this.tutorials.onboardingVideo(id);
  }

  createOnboardingVideo(dto: OnboardingVideoDto, actorId?: string) {
    return this.tutorials.createOnboardingVideo(dto, actorId);
  }

  updateOnboardingVideo(id: string, dto: Partial<OnboardingVideoDto>, actorId?: string) {
    return this.tutorials.updateOnboardingVideo(id, dto, actorId);
  }
}
