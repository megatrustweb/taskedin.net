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
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import {
  CreateRoleDto,
  DeleteRoleDto,
  ListRolesQueryDto,
  RoleIdParamDto,
  UpdateRoleDto
} from "./dto/roles.dto.js";
import { RolesService } from "./roles.service.js";

const roleIdPipe = new ValidationPipe({
  expectedType: RoleIdParamDto,
  forbidNonWhitelisted: true,
  transform: true,
  whitelist: true
});

const listRolesPipe = new ValidationPipe({
  expectedType: ListRolesQueryDto,
  forbidNonWhitelisted: true,
  transform: true,
  whitelist: true
});

@ApiTags("roles")
@ApiBearerAuth()
@ApiExtraModels(CreateRoleDto, UpdateRoleDto, DeleteRoleDto)
@Controller()
export class RolesController {
  constructor(@Inject(RolesService) private readonly roles: RolesService) {}

  @Get("permissions/catalog")
  @RequirePermissions("roles.read")
  catalog() {
    return this.roles.catalog();
  }

  @Get("roles")
  @RequirePermissions("roles.read")
  list(@Query(listRolesPipe) query: ListRolesQueryDto) {
    return this.roles.list(query);
  }

  @Get("roles/:id")
  @RequirePermissions("roles.read")
  get(@Param(roleIdPipe) params: RoleIdParamDto) {
    return this.roles.get(params.id);
  }

  @Post("roles")
  @ApiBody({ type: CreateRoleDto })
  @RequirePermissions("roles.write")
  create(
    @Body(strictValidationPipe(CreateRoleDto)) dto: CreateRoleDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.roles.create(dto, actor?.id);
  }

  @Patch("roles/:id")
  @ApiBody({ type: UpdateRoleDto })
  @RequirePermissions("roles.write")
  update(
    @Param(roleIdPipe) params: RoleIdParamDto,
    @Body(strictValidationPipe(UpdateRoleDto)) dto: UpdateRoleDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.roles.update(params.id, dto, actor?.id);
  }

  @Post("roles/:id/delete-preview")
  @RequirePermissions("roles.write")
  deletePreview(@Param(roleIdPipe) params: RoleIdParamDto) {
    return this.roles.deletePreview(params.id);
  }

  @Delete("roles/:id")
  @ApiBody({ type: DeleteRoleDto })
  @RequirePermissions("roles.write")
  remove(
    @Param(roleIdPipe) params: RoleIdParamDto,
    @Body(strictValidationPipe(DeleteRoleDto)) dto: DeleteRoleDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.roles.remove(params.id, dto, actor?.id);
  }
}
