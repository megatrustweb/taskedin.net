import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Put,
  Query
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiExtraModels, ApiTags } from "@nestjs/swagger";

import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import {
  CheckPopupTargetConflictsDto,
  CreatePopupDto,
  DuplicatePopupDto,
  ListPopupsQueryDto,
  PopupIdParamDto,
  PopupTypeParamDto,
  PopupVersionDto,
  PopupVersionQueryDto,
  UpdatePopupDto,
  WritePopupTypeDefaultsDto
} from "./dto/popups.dto.js";
import { PopupsService } from "./popups.service.js";
import { PopupTypeDefaultsService } from "./popup-type-defaults.service.js";

@ApiTags("cms-popups")
@ApiBearerAuth()
@ApiExtraModels(
  CreatePopupDto,
  UpdatePopupDto,
  DuplicatePopupDto,
  PopupVersionDto,
  CheckPopupTargetConflictsDto
)
@Controller("cms/popups")
export class PopupsController {
  constructor(
    @Inject(PopupsService) private readonly popups: PopupsService,
    @Inject(PopupTypeDefaultsService) private readonly types: PopupTypeDefaultsService
  ) {}

  @Get()
  @RequirePermissions("popups.read")
  list(@Query(strictValidationPipe(ListPopupsQueryDto)) query: ListPopupsQueryDto) {
    return this.popups.list(query);
  }

  @Post("check-target-conflicts")
  @ApiBody({ type: CheckPopupTargetConflictsDto })
  @RequirePermissions("popups.read")
  checkTargetConflicts(
    @Body(strictValidationPipe(CheckPopupTargetConflictsDto)) dto: CheckPopupTargetConflictsDto
  ) {
    return this.popups.checkTargetConflicts(dto);
  }

  @Get("types")
  @RequirePermissions("popups.read")
  listTypes() {
    return this.types.list();
  }

  @Put("types/:kind")
  @ApiBody({ type: WritePopupTypeDefaultsDto })
  @RequirePermissions("popups.write")
  updateTypeDefaults(
    @Param(strictValidationPipe(PopupTypeParamDto)) params: PopupTypeParamDto,
    @Body(strictValidationPipe(WritePopupTypeDefaultsDto)) dto: WritePopupTypeDefaultsDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.types.update(params.kind, dto, actor?.id);
  }

  @Get(":id")
  @RequirePermissions("popups.read")
  get(@Param(strictValidationPipe(PopupIdParamDto)) params: PopupIdParamDto) {
    return this.popups.get(params.id);
  }

  @Post()
  @ApiBody({ type: CreatePopupDto })
  @RequirePermissions("popups.write")
  create(
    @Body(strictValidationPipe(CreatePopupDto)) dto: CreatePopupDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.popups.create(dto, actor?.id);
  }

  @Patch(":id")
  @ApiBody({ type: UpdatePopupDto })
  @RequirePermissions("popups.write")
  update(
    @Param(strictValidationPipe(PopupIdParamDto)) params: PopupIdParamDto,
    @Body(strictValidationPipe(UpdatePopupDto)) dto: UpdatePopupDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.popups.update(params.id, dto, actor?.id);
  }

  @Post(":id/duplicate")
  @ApiBody({ type: DuplicatePopupDto })
  @RequirePermissions("popups.write")
  duplicate(
    @Param(strictValidationPipe(PopupIdParamDto)) params: PopupIdParamDto,
    @Body(strictValidationPipe(DuplicatePopupDto)) dto: DuplicatePopupDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.popups.duplicate(params.id, dto, actor?.id);
  }

  @Post(":id/activate")
  @ApiBody({ type: PopupVersionDto })
  @RequirePermissions("popups.publish")
  activate(
    @Param(strictValidationPipe(PopupIdParamDto)) params: PopupIdParamDto,
    @Body(strictValidationPipe(PopupVersionDto)) dto: PopupVersionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.popups.activate(params.id, dto, actor?.id);
  }

  @Post(":id/deactivate")
  @ApiBody({ type: PopupVersionDto })
  @RequirePermissions("popups.write")
  deactivate(
    @Param(strictValidationPipe(PopupIdParamDto)) params: PopupIdParamDto,
    @Body(strictValidationPipe(PopupVersionDto)) dto: PopupVersionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.popups.deactivate(params.id, dto, actor?.id);
  }

  @Post(":id/archive")
  @ApiBody({ type: PopupVersionDto })
  @RequirePermissions("popups.write")
  archive(
    @Param(strictValidationPipe(PopupIdParamDto)) params: PopupIdParamDto,
    @Body(strictValidationPipe(PopupVersionDto)) dto: PopupVersionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.popups.archive(params.id, dto, actor?.id);
  }

  @Post(":id/reset-dismissal")
  @ApiBody({ type: PopupVersionDto })
  @RequirePermissions("popups.write")
  resetDismissal(
    @Param(strictValidationPipe(PopupIdParamDto)) params: PopupIdParamDto,
    @Body(strictValidationPipe(PopupVersionDto)) dto: PopupVersionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.popups.resetDismissal(params.id, dto, actor?.id);
  }

  @Delete(":id")
  @RequirePermissions("popups.write")
  remove(
    @Param(strictValidationPipe(PopupIdParamDto)) params: PopupIdParamDto,
    @Query(strictValidationPipe(PopupVersionQueryDto)) query: PopupVersionQueryDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.popups.remove(params.id, query.expectedVersion, actor?.id);
  }
}
