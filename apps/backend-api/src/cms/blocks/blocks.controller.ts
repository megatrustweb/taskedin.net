import { Body, Controller, Get, Inject, Param, Patch, Query, ValidationPipe } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiExtraModels, ApiTags } from "@nestjs/swagger";

import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import { BlocksService } from "./blocks.service.js";
import {
  BlockIdParamDto,
  BlockUsageQueryDto,
  ListBlocksQueryDto,
  SetBlockStatusDto,
  UpdateBlockDefaultsDto
} from "./dto/blocks.dto.js";

const listBlocksPipe = new ValidationPipe({
  expectedType: ListBlocksQueryDto,
  forbidNonWhitelisted: true,
  transform: true,
  whitelist: true
});

const blockIdPipe = new ValidationPipe({
  expectedType: BlockIdParamDto,
  forbidNonWhitelisted: true,
  transform: true,
  whitelist: true
});

@ApiTags("cms-blocks")
@ApiBearerAuth()
@ApiExtraModels(ListBlocksQueryDto, BlockUsageQueryDto, UpdateBlockDefaultsDto)
@Controller("cms/blocks")
export class BlocksController {
  constructor(@Inject(BlocksService) private readonly blocks: BlocksService) {}

  @Get()
  @RequirePermissions("blocks.read")
  list(
    @Query(listBlocksPipe) query: ListBlocksQueryDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.blocks.list(query, actor.permissions);
  }

  @Get(":id")
  @RequirePermissions("blocks.read")
  get(@Param(blockIdPipe) params: BlockIdParamDto, @CurrentStaff() actor: AuthenticatedStaff) {
    return this.blocks.get(params.id, actor.permissions);
  }

  @Get(":id/usage/pages")
  @RequirePermissions("blocks.read", "pages.read")
  pageUsage(
    @Param(blockIdPipe) params: BlockIdParamDto,
    @Query(strictValidationPipe(BlockUsageQueryDto)) query: BlockUsageQueryDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.blocks.pageUsage(params.id, query, actor.permissions);
  }

  @Get(":id/usage/templates")
  @RequirePermissions("blocks.read", "templates.read")
  templateUsage(
    @Param(blockIdPipe) params: BlockIdParamDto,
    @Query(strictValidationPipe(BlockUsageQueryDto)) query: BlockUsageQueryDto
  ) {
    return this.blocks.templateUsage(params.id, query);
  }

  @Patch(":id/status")
  @ApiBody({ type: SetBlockStatusDto })
  @RequirePermissions("blocks.write")
  setStatus(
    @Param(blockIdPipe) params: BlockIdParamDto,
    @Body(strictValidationPipe(SetBlockStatusDto)) dto: SetBlockStatusDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.blocks.setStatus(params.id, dto, actor.id);
  }

  @Patch(":id")
  @ApiBody({ type: UpdateBlockDefaultsDto })
  @RequirePermissions("blocks.write")
  update(
    @Param(blockIdPipe) params: BlockIdParamDto,
    @Body(strictValidationPipe(UpdateBlockDefaultsDto)) dto: UpdateBlockDefaultsDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.blocks.updateDefaults(params.id, dto, actor.id, actor.permissions);
  }
}
