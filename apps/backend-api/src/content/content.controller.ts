import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { ContentService } from "./content.service.js";
import {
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

@ApiTags("content")
@ApiBearerAuth()
@Controller("content")
export class ContentController {
  constructor(@Inject(ContentService) private readonly content: ContentService) {}

  @Get("features")
  @RequirePermissions("features.read")
  features() {
    return this.content.features();
  }

  @Get("features/:pageId")
  @RequirePermissions("features.read")
  feature(@Param("pageId") pageId: string) {
    return this.content.feature(pageId);
  }

  @Put("features/:pageId")
  @RequirePermissions("features.write")
  upsertFeature(
    @Param("pageId") pageId: string,
    @Body(strictValidationPipe(FeatureDto)) dto: FeatureDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.upsertFeature(pageId, dto, actor?.id);
  }

  @Get("feature-categories")
  @RequirePermissions("features.read")
  featureCategories() {
    return this.content.featureCategories();
  }

  @Get("feature-categories/:id")
  @RequirePermissions("features.read")
  featureCategory(@Param("id", ParseUUIDPipe) id: string) {
    return this.content.featureCategory(id);
  }

  @Get("feature-categories/:id/dependencies")
  @RequirePermissions("features.read")
  featureCategoryDependencies(@Param("id", ParseUUIDPipe) id: string) {
    return this.content.editorialTaxonomyDependencies("featureCategory", id);
  }

  @Post("feature-categories")
  @RequirePermissions("features.write")
  createFeatureCategory(
    @Body(strictValidationPipe(FeatureCategoryDto)) dto: FeatureCategoryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.createFeatureCategory(dto, actor?.id);
  }

  @Patch("feature-categories/:id")
  @RequirePermissions("features.write")
  updateFeatureCategory(
    @Param("id", ParseUUIDPipe) id: string,
    @Body(strictValidationPipe(UpdateFeatureCategoryDto)) dto: UpdateFeatureCategoryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.updateFeatureCategory(id, dto, actor?.id);
  }

  @Delete("feature-categories/:id")
  @RequirePermissions("features.write", "features.taxonomy.delete")
  deleteFeatureCategory(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.deleteEditorialTaxonomy("featureCategory", id, actor?.id);
  }

  @Get("blog-categories")
  @RequirePermissions("blog.read")
  blogCategories() {
    return this.content.blogCategories();
  }

  @Get("blog-categories/:id")
  @RequirePermissions("blog.read")
  blogCategory(@Param("id") id: string) {
    return this.content.blogCategory(id);
  }

  @Get("blog-categories/:id/dependencies")
  @RequirePermissions("blog.read")
  blogCategoryDependencies(@Param("id", ParseUUIDPipe) id: string) {
    return this.content.editorialTaxonomyDependencies("blogCategory", id);
  }

  @Post("blog-categories")
  @RequirePermissions("blog.write")
  createBlogCategory(
    @Body(strictValidationPipe(BlogCategoryDto)) dto: BlogCategoryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.createBlogCategory(dto, actor?.id);
  }

  @Patch("blog-categories/:id")
  @RequirePermissions("blog.write")
  updateBlogCategory(
    @Param("id") id: string,
    @Body(strictValidationPipe(BlogCategoryDto)) dto: BlogCategoryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.updateBlogCategory(id, dto, actor?.id);
  }

  @Delete("blog-categories/:id")
  @RequirePermissions("blog.write", "blog.taxonomy.delete")
  deleteBlogCategory(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.deleteEditorialTaxonomy("blogCategory", id, actor?.id);
  }

  @Get("blog-tags")
  @RequirePermissions("blog.read")
  blogTags() {
    return this.content.blogTags();
  }

  @Get("blog-tags/:id")
  @RequirePermissions("blog.read")
  blogTag(@Param("id") id: string) {
    return this.content.blogTag(id);
  }

  @Get("blog-tags/:id/dependencies")
  @RequirePermissions("blog.read")
  blogTagDependencies(@Param("id", ParseUUIDPipe) id: string) {
    return this.content.editorialTaxonomyDependencies("blogTag", id);
  }

  @Post("blog-tags")
  @RequirePermissions("blog.write")
  createBlogTag(
    @Body(strictValidationPipe(BlogTagDto)) dto: BlogTagDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.createBlogTag(dto, actor?.id);
  }

  @Patch("blog-tags/:id")
  @RequirePermissions("blog.write")
  updateBlogTag(
    @Param("id") id: string,
    @Body(strictValidationPipe(BlogTagDto)) dto: BlogTagDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.updateBlogTag(id, dto, actor?.id);
  }

  @Delete("blog-tags/:id")
  @RequirePermissions("blog.write", "blog.taxonomy.delete")
  deleteBlogTag(
    @Param("id", ParseUUIDPipe) id: string,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.deleteEditorialTaxonomy("blogTag", id, actor?.id);
  }

  @Get("blog-posts")
  @RequirePermissions("blog.read")
  blogPosts() {
    return this.content.blogPosts();
  }

  @Get("blog-posts/:id")
  @RequirePermissions("blog.read")
  blogPost(@Param("id") id: string) {
    return this.content.blogPost(id);
  }

  @Post("blog-posts")
  @RequirePermissions("blog.write")
  createBlogPost(
    @Body(strictValidationPipe(BlogPostDto)) dto: BlogPostDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.createBlogPost(dto, actor?.id);
  }

  @Patch("blog-posts/:id")
  @RequirePermissions("blog.write")
  updateBlogPost(
    @Param("id") id: string,
    @Body(strictValidationPipe(BlogPostDto)) dto: BlogPostDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.updateBlogPost(id, dto, actor?.id);
  }

  @Get("faq-categories")
  @RequirePermissions("pages.read")
  faqCategories() {
    return this.content.faqCategories();
  }

  @Get("faq-categories/:id")
  @RequirePermissions("pages.read")
  faqCategory(@Param("id") id: string) {
    return this.content.faqCategory(id);
  }

  @Post("faq-categories")
  @RequirePermissions("pages.write")
  createFaqCategory(
    @Body(strictValidationPipe(FAQCategoryDto)) dto: FAQCategoryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.createFaqCategory(dto, actor?.id);
  }

  @Patch("faq-categories/:id")
  @RequirePermissions("pages.write")
  updateFaqCategory(
    @Param("id") id: string,
    @Body(strictValidationPipe(FAQCategoryDto)) dto: FAQCategoryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.updateFaqCategory(id, dto, actor?.id);
  }

  @Get("faq-link-pages")
  @RequirePermissions("pages.read")
  faqLinkPages() {
    return this.content.faqLinkPages();
  }

  @Get("faqs")
  @RequirePermissions("pages.read")
  faqs() {
    return this.content.faqs();
  }

  @Get("faqs/:id")
  @RequirePermissions("pages.read")
  faq(@Param("id") id: string) {
    return this.content.faq(id);
  }

  @Post("faqs")
  @RequirePermissions("pages.write")
  createFaq(
    @Body(strictValidationPipe(FAQItemDto)) dto: FAQItemDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.createFaq(dto, actor?.id);
  }

  @Patch("faqs/:id")
  @RequirePermissions("pages.write")
  updateFaq(
    @Param("id") id: string,
    @Body(strictValidationPipe(FAQItemDto)) dto: FAQItemDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.updateFaq(id, dto, actor?.id);
  }

  @Get("onboarding-categories")
  @RequirePermissions("pages.read")
  onboardingCategories() {
    return this.content.onboardingCategories();
  }

  @Get("onboarding-categories/:id")
  @RequirePermissions("pages.read")
  onboardingCategory(@Param("id") id: string) {
    return this.content.onboardingCategory(id);
  }

  @Post("onboarding-categories")
  @RequirePermissions("pages.write")
  createOnboardingCategory(
    @Body(strictValidationPipe(OnboardingCategoryDto)) dto: OnboardingCategoryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.createOnboardingCategory(dto, actor?.id);
  }

  @Patch("onboarding-categories/:id")
  @RequirePermissions("pages.write")
  updateOnboardingCategory(
    @Param("id") id: string,
    @Body(strictValidationPipe(OnboardingCategoryDto)) dto: OnboardingCategoryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.updateOnboardingCategory(id, dto, actor?.id);
  }

  @Get("onboarding-videos")
  @RequirePermissions("pages.read")
  onboardingVideos() {
    return this.content.onboardingVideos();
  }

  @Get("onboarding-videos/:id")
  @RequirePermissions("pages.read")
  onboardingVideo(@Param("id") id: string) {
    return this.content.onboardingVideo(id);
  }

  @Post("onboarding-videos")
  @RequirePermissions("pages.write")
  createOnboardingVideo(
    @Body(strictValidationPipe(OnboardingVideoDto)) dto: OnboardingVideoDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.createOnboardingVideo(dto, actor?.id);
  }

  @Patch("onboarding-videos/:id")
  @RequirePermissions("pages.write")
  updateOnboardingVideo(
    @Param("id") id: string,
    @Body(strictValidationPipe(OnboardingVideoDto)) dto: OnboardingVideoDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.content.updateOnboardingVideo(id, dto, actor?.id);
  }
}
