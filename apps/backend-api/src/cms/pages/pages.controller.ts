import {
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  UseGuards
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiExtraModels, ApiTags } from "@nestjs/swagger";

import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import { SectionHistoryDto } from "../composition/dto/section-history.dto.js";
import { PageCompositionService } from "../composition/page-composition.service.js";
import {
  AddPageSectionDto,
  ApplyPageTemplateDto,
  BulkPageStatusDto,
  CreateBlogPageDto,
  CreateFeaturePageDto,
  CreatePageDto,
  ListPagesQueryDto,
  PageIdParamDto,
  PageSectionParamsDto,
  PageSlugAvailabilityQueryDto,
  PageSectionVersionDto,
  ReorderPageSectionsDto,
  SetPageSectionVisibilityDto,
  UpdateBlogPageTaxonomyDto,
  UpdatePageDto,
  UpdatePageSectionDto
} from "./dto/pages.dto.js";
import { PagesService } from "./pages.service.js";

const pageIdPipe = strictValidationPipe(PageIdParamDto);
const pageSectionParamsPipe = strictValidationPipe(PageSectionParamsDto);

import { PageDomainGuard } from "./page-domain.guard.js";

@ApiTags("cms-pages")
@UseGuards(PageDomainGuard)
@ApiBearerAuth()
@ApiExtraModels(CreatePageDto, UpdatePageDto, BulkPageStatusDto, UpdatePageSectionDto)
@Controller("cms/pages")
export class PagesController {
  constructor(
    @Inject(PagesService) private readonly pages: PagesService,
    @Inject(PageCompositionService) private readonly composition: PageCompositionService
  ) {}

  @Get()
  @RequirePermissions("pages.read")
  list(
    @Query(strictValidationPipe(ListPagesQueryDto)) query: ListPagesQueryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    const permission =
      query.scope === "features" ? "features.read" : query.scope === "blogs" ? "blog.read" : null;
    if (permission && !actor?.permissions.includes(permission)) throw new ForbiddenException();
    return this.pages.list(query, actor?.permissions ?? []);
  }

  @Get("options")
  @RequirePermissions("pages.read")
  options(@CurrentStaff() actor?: AuthenticatedStaff) {
    return this.pages.options(actor?.permissions ?? []);
  }

  @Get("slug-availability")
  @RequirePermissions("pages.read")
  slugAvailability(
    @Query(strictValidationPipe(PageSlugAvailabilityQueryDto)) query: PageSlugAvailabilityQueryDto
  ) {
    return this.pages.slugAvailability(query.slug, query.language, query.excludeId);
  }

  @Get(":id")
  @RequirePermissions("pages.read")
  get(@Param(pageIdPipe) params: PageIdParamDto) {
    return this.pages.get(params.id);
  }

  @Post()
  @ApiBody({ type: CreatePageDto })
  @RequirePermissions("pages.write")
  create(
    @Body(strictValidationPipe(CreatePageDto)) dto: CreatePageDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.pages.create(dto, actor?.id);
  }

  @Post("features")
  @RequirePermissions("pages.write", "features.write")
  createFeature(
    @Body(strictValidationPipe(CreateFeaturePageDto)) input: CreateFeaturePageDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    const canApplyTemplates =
      actor?.permissions.includes("templates.read") &&
      actor.permissions.includes("page_builder.write");
    return this.pages.createEditorial({ scope: "features", input, canApplyTemplates }, actor?.id);
  }

  @Post("blogs")
  @ApiBody({ type: CreateBlogPageDto })
  @RequirePermissions("pages.write", "blog.write")
  createBlog(
    @Body(strictValidationPipe(CreateBlogPageDto)) input: CreateBlogPageDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.pages.createEditorial({ scope: "blogs", input }, actor?.id);
  }

  @Get("blogs/:id/settings")
  @RequirePermissions("pages.read", "blog.read")
  blogSettings(@Param(pageIdPipe) params: PageIdParamDto) {
    return this.pages.blogSettings(params.id);
  }

  @Patch("blogs/:id/taxonomy")
  @ApiBody({ type: UpdateBlogPageTaxonomyDto })
  @RequirePermissions("pages.write", "blog.write")
  editBlogTaxonomy(
    @Param(pageIdPipe) params: PageIdParamDto,
    @Body(strictValidationPipe(UpdateBlogPageTaxonomyDto)) input: UpdateBlogPageTaxonomyDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.pages.editBlogTaxonomy(params.id, input, actor?.id);
  }

  @Patch("bulk-status")
  @ApiBody({ type: BulkPageStatusDto })
  @RequirePermissions("pages.publish")
  bulkStatus(
    @Body(strictValidationPipe(BulkPageStatusDto)) dto: BulkPageStatusDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.pages.bulkStatus(dto, actor?.id, actor?.permissions ?? []);
  }

  @Patch(":id")
  @ApiBody({ type: UpdatePageDto })
  @RequirePermissions("pages.write")
  update(
    @Param(pageIdPipe) params: PageIdParamDto,
    @Body(strictValidationPipe(UpdatePageDto)) dto: UpdatePageDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.pages.update(params.id, dto, actor?.id);
  }

  @Post(":id/publish")
  @RequirePermissions("pages.publish")
  publish(@Param(pageIdPipe) params: PageIdParamDto, @CurrentStaff() actor?: AuthenticatedStaff) {
    return this.pages.publish(params.id, actor?.id, actor?.permissions ?? []);
  }

  @Post(":id/unpublish")
  @RequirePermissions("pages.publish")
  unpublish(@Param(pageIdPipe) params: PageIdParamDto, @CurrentStaff() actor?: AuthenticatedStaff) {
    return this.pages.unpublish(params.id, actor?.id, actor?.permissions ?? []);
  }

  @Get(":id/preview-data")
  @RequirePermissions("pages.read")
  previewData(
    @Param(pageIdPipe) params: PageIdParamDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.pages.previewData(params.id, actor?.permissions ?? []);
  }

  @Post(":id/apply-template")
  @ApiBody({ type: ApplyPageTemplateDto })
  @RequirePermissions("page_builder.write")
  applyTemplate(
    @Param(pageIdPipe) params: PageIdParamDto,
    @Body(strictValidationPipe(ApplyPageTemplateDto)) dto: ApplyPageTemplateDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.applyTemplate(params.id, dto, actor?.id);
  }

  @Post(":id/sections")
  @ApiBody({ type: AddPageSectionDto })
  @RequirePermissions("page_builder.write")
  addSection(
    @Param(pageIdPipe) params: PageIdParamDto,
    @Body(strictValidationPipe(AddPageSectionDto)) dto: AddPageSectionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.add(params.id, dto, actor?.id);
  }

  @Post(":id/sections/history")
  @ApiBody({ type: SectionHistoryDto })
  @RequirePermissions("page_builder.write")
  restoreSectionHistory(
    @Param(pageIdPipe) params: PageIdParamDto,
    @Body(strictValidationPipe(SectionHistoryDto)) dto: SectionHistoryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.history(params.id, dto, actor?.id);
  }

  @Patch(":id/sections/reorder")
  @ApiBody({ type: ReorderPageSectionsDto })
  @RequirePermissions("page_builder.write")
  reorderSections(
    @Param(pageIdPipe) params: PageIdParamDto,
    @Body(strictValidationPipe(ReorderPageSectionsDto)) dto: ReorderPageSectionsDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.reorder(params.id, dto, actor?.id);
  }

  @Patch(":id/sections/:sectionId")
  @ApiBody({ type: UpdatePageSectionDto })
  @RequirePermissions("page_builder.write")
  updateSection(
    @Param(pageSectionParamsPipe) params: PageSectionParamsDto,
    @Body(strictValidationPipe(UpdatePageSectionDto)) dto: UpdatePageSectionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.update(params.id, params.sectionId, dto, actor?.id);
  }

  @Post(":id/sections/:sectionId/duplicate")
  @ApiBody({ type: PageSectionVersionDto })
  @RequirePermissions("page_builder.write")
  duplicateSection(
    @Param(pageSectionParamsPipe) params: PageSectionParamsDto,
    @Body(strictValidationPipe(PageSectionVersionDto)) dto: PageSectionVersionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.duplicate(params.id, params.sectionId, dto, actor?.id);
  }

  @Patch(":id/sections/:sectionId/visibility")
  @ApiBody({ type: SetPageSectionVisibilityDto })
  @RequirePermissions("page_builder.write")
  setSectionVisibility(
    @Param(pageSectionParamsPipe) params: PageSectionParamsDto,
    @Body(strictValidationPipe(SetPageSectionVisibilityDto)) dto: SetPageSectionVisibilityDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.setVisibility(params.id, params.sectionId, dto, actor?.id);
  }

  @Delete(":id/sections/:sectionId")
  @RequirePermissions("page_builder.write")
  removeSection(
    @Param(pageSectionParamsPipe) params: PageSectionParamsDto,
    @Query(strictValidationPipe(PageSectionVersionDto)) query: PageSectionVersionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.remove(params.id, params.sectionId, query, actor?.id);
  }
}
