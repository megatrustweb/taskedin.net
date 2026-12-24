import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  ValidationPipe
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiExtraModels, ApiTags } from "@nestjs/swagger";

import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import { SectionHistoryDto } from "../composition/dto/section-history.dto.js";
import { TemplateCompositionService } from "../composition/template-composition.service.js";
import {
  AddTemplateSectionDto,
  RemoveTemplateSectionQueryDto,
  ReorderSectionsDto,
  SectionVersionPreconditionsDto,
  SetSectionVisibilityDto,
  TemplateSectionParamsDto,
  UpdateOwnedSectionDto
} from "../composition/dto/composition.dto.js";
import {
  CreateTemplateDto,
  DuplicateTemplateDto,
  ListTemplatesQueryDto,
  SetTemplateStatusDto,
  TemplateKeyAvailabilityQueryDto,
  TemplateIdParamDto,
  UpdateTemplateDto
} from "./dto/templates.dto.js";
import { TemplatesService } from "./templates.service.js";

const templateIdPipe = new ValidationPipe({
  expectedType: TemplateIdParamDto,
  forbidNonWhitelisted: true,
  transform: true,
  whitelist: true
});

const listTemplatesPipe = new ValidationPipe({
  expectedType: ListTemplatesQueryDto,
  forbidNonWhitelisted: true,
  transform: true,
  whitelist: true
});

const templateSectionParamsPipe = new ValidationPipe({
  expectedType: TemplateSectionParamsDto,
  forbidNonWhitelisted: true,
  transform: true,
  whitelist: true
});

@ApiTags("cms-templates")
@ApiBearerAuth()
@ApiExtraModels(CreateTemplateDto, UpdateTemplateDto, DuplicateTemplateDto, SetTemplateStatusDto)
@Controller("cms/templates")
export class TemplatesController {
  constructor(
    @Inject(TemplatesService) private readonly templates: TemplatesService,
    @Inject(TemplateCompositionService)
    private readonly composition: TemplateCompositionService
  ) {}

  @Get()
  @RequirePermissions("templates.read")
  list(@Query(listTemplatesPipe) query: ListTemplatesQueryDto) {
    return this.templates.list(query);
  }

  @Get("key-availability")
  @RequirePermissions("templates.read")
  keyAvailability(
    @Query(strictValidationPipe(TemplateKeyAvailabilityQueryDto))
    query: TemplateKeyAvailabilityQueryDto
  ) {
    return this.templates.keyAvailability(query.key, query.excludeId);
  }

  @Get(":id")
  @RequirePermissions("templates.read")
  get(@Param(templateIdPipe) params: TemplateIdParamDto) {
    return this.templates.get(params.id);
  }

  @Post()
  @ApiBody({ type: CreateTemplateDto })
  @RequirePermissions("templates.write")
  create(
    @Body(strictValidationPipe(CreateTemplateDto)) dto: CreateTemplateDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.templates.create(dto, actor?.id);
  }

  @Patch(":id")
  @ApiBody({ type: UpdateTemplateDto })
  @RequirePermissions("templates.write")
  update(
    @Param(templateIdPipe) params: TemplateIdParamDto,
    @Body(strictValidationPipe(UpdateTemplateDto)) dto: UpdateTemplateDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.templates.update(params.id, dto, actor?.id);
  }

  @Post(":id/duplicate")
  @ApiBody({ type: DuplicateTemplateDto })
  @RequirePermissions("templates.write")
  duplicate(
    @Param(templateIdPipe) params: TemplateIdParamDto,
    @Body(strictValidationPipe(DuplicateTemplateDto)) dto: DuplicateTemplateDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.templates.duplicate(params.id, dto, actor?.id);
  }

  @Patch(":id/status")
  @ApiBody({ type: SetTemplateStatusDto })
  @RequirePermissions("templates.write")
  setStatus(
    @Param(templateIdPipe) params: TemplateIdParamDto,
    @Body(strictValidationPipe(SetTemplateStatusDto)) dto: SetTemplateStatusDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.templates.setStatus(params.id, dto, actor?.id);
  }

  @Get(":id/dependencies")
  @RequirePermissions("templates.read")
  dependencies(@Param(templateIdPipe) params: TemplateIdParamDto) {
    return this.templates.dependencies(params.id);
  }

  @Post(":id/sections")
  @ApiBody({ type: AddTemplateSectionDto })
  @RequirePermissions("templates.write")
  addSection(
    @Param(templateIdPipe) params: TemplateIdParamDto,
    @Body(strictValidationPipe(AddTemplateSectionDto)) dto: AddTemplateSectionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.add(params.id, dto, actor?.id);
  }

  @Post(":id/sections/history")
  @ApiBody({ type: SectionHistoryDto })
  @RequirePermissions("templates.write")
  restoreSectionHistory(
    @Param(templateIdPipe) params: TemplateIdParamDto,
    @Body(strictValidationPipe(SectionHistoryDto)) dto: SectionHistoryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.history(params.id, dto, actor?.id);
  }

  @Patch(":id/sections/reorder")
  @ApiBody({ type: ReorderSectionsDto })
  @RequirePermissions("templates.write")
  reorderSections(
    @Param(templateIdPipe) params: TemplateIdParamDto,
    @Body(strictValidationPipe(ReorderSectionsDto)) dto: ReorderSectionsDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.reorder(params.id, dto, actor?.id);
  }

  @Patch(":id/sections/:sectionId")
  @ApiBody({ type: UpdateOwnedSectionDto })
  @RequirePermissions("templates.write")
  updateSection(
    @Param(templateSectionParamsPipe) params: TemplateSectionParamsDto,
    @Body(strictValidationPipe(UpdateOwnedSectionDto)) dto: UpdateOwnedSectionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.update(params.id, params.sectionId, dto, actor?.id);
  }

  @Post(":id/sections/:sectionId/duplicate")
  @ApiBody({ type: SectionVersionPreconditionsDto })
  @RequirePermissions("templates.write")
  duplicateSection(
    @Param(templateSectionParamsPipe) params: TemplateSectionParamsDto,
    @Body(strictValidationPipe(SectionVersionPreconditionsDto)) dto: SectionVersionPreconditionsDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.duplicate(params.id, params.sectionId, dto, actor?.id);
  }

  @Patch(":id/sections/:sectionId/visibility")
  @ApiBody({ type: SetSectionVisibilityDto })
  @RequirePermissions("templates.write")
  setSectionVisibility(
    @Param(templateSectionParamsPipe) params: TemplateSectionParamsDto,
    @Body(strictValidationPipe(SetSectionVisibilityDto)) dto: SetSectionVisibilityDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.setVisibility(params.id, params.sectionId, dto, actor?.id);
  }

  @Delete(":id/sections/:sectionId")
  @RequirePermissions("templates.write")
  removeSection(
    @Param(templateSectionParamsPipe) params: TemplateSectionParamsDto,
    @Query(strictValidationPipe(RemoveTemplateSectionQueryDto))
    query: RemoveTemplateSectionQueryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.composition.remove(params.id, params.sectionId, query, actor?.id);
  }
}
