import {
  Body,
  Controller,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Query,
  ValidationPipe,
  UseGuards
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiExtraModels, ApiTags } from "@nestjs/swagger";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import {
  CreateStaffDto,
  ListStaffQueryDto,
  StaffIdParamDto,
  StaffStatusMutationDto,
  UpdateStaffDto
} from "./dto/staff.dto.js";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import { StaffTargetGuard } from "./staff-target.guard.js";
import { StaffRemovalService } from "./staff-removal.service.js";
import { StaffService } from "./staff.service.js";

const staffIdPipe = new ValidationPipe({
  expectedType: StaffIdParamDto,
  forbidNonWhitelisted: true,
  transform: true,
  whitelist: true
});
const listStaffPipe = new ValidationPipe({
  expectedType: ListStaffQueryDto,
  forbidNonWhitelisted: true,
  transform: true,
  whitelist: true
});

@ApiTags("staff")
@ApiBearerAuth()
@ApiExtraModels(CreateStaffDto, UpdateStaffDto, StaffStatusMutationDto)
@UseGuards(StaffTargetGuard)
@Controller("staff")
export class StaffController {
  constructor(
    @Inject(StaffService) private readonly staff: StaffService,
    @Inject(StaffRemovalService) private readonly removal: StaffRemovalService
  ) {}

  @Post(":id/purge")
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("staff.read", "staff.write", "staff.delete")
  @ApiBody({ type: StaffStatusMutationDto })
  remove(
    @Param(staffIdPipe) params: StaffIdParamDto,
    @Body(strictValidationPipe(StaffStatusMutationDto)) input: StaffStatusMutationDto,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.removal.remove(params.id, input.expectedVersion, actor.id);
  }

  @Get()
  @RequirePermissions("staff.read")
  list(@Query(listStaffPipe) query: ListStaffQueryDto) {
    return this.staff.list(query);
  }

  @Get("role-options")
  @RequirePermissions("staff.read")
  roleOptions() {
    return this.staff.roleOptions();
  }

  @Get(":id")
  @RequirePermissions("staff.read")
  get(@Param(staffIdPipe) params: StaffIdParamDto) {
    return this.staff.get(params.id);
  }

  @Post()
  @ApiBody({ type: CreateStaffDto })
  @RequirePermissions("staff.write")
  create(
    @Body(strictValidationPipe(CreateStaffDto)) dto: CreateStaffDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.staff.create(dto, actor?.id);
  }

  @Patch(":id")
  @ApiBody({ type: UpdateStaffDto })
  @RequirePermissions("staff.write")
  update(
    @Param(staffIdPipe) params: StaffIdParamDto,
    @Body(strictValidationPipe(UpdateStaffDto)) dto: UpdateStaffDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.staff.update(params.id, dto, actor?.id);
  }

  @Patch(":id/enable")
  @RequirePermissions("staff.write")
  enable(
    @Param(staffIdPipe) params: StaffIdParamDto,
    @Body(strictValidationPipe(StaffStatusMutationDto)) dto: StaffStatusMutationDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.staff.changeStatus(params.id, "ACTIVE", dto, actor?.id, "enable");
  }

  @Patch(":id/disable")
  @RequirePermissions("staff.write")
  disable(
    @Param(staffIdPipe) params: StaffIdParamDto,
    @Body(strictValidationPipe(StaffStatusMutationDto)) dto: StaffStatusMutationDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.staff.changeStatus(params.id, "DISABLED", dto, actor?.id, "disable");
  }

  @Patch(":id/archive")
  @RequirePermissions("staff.write")
  archive(
    @Param(staffIdPipe) params: StaffIdParamDto,
    @Body(strictValidationPipe(StaffStatusMutationDto)) dto: StaffStatusMutationDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.staff.changeStatus(params.id, "ARCHIVED", dto, actor?.id, "archive");
  }

  @Patch(":id/restore")
  @RequirePermissions("staff.write")
  restore(
    @Param(staffIdPipe) params: StaffIdParamDto,
    @Body(strictValidationPipe(StaffStatusMutationDto)) dto: StaffStatusMutationDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.staff.changeStatus(params.id, "DISABLED", dto, actor?.id, "restore");
  }
}
