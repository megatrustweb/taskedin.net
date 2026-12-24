import {
  Body,
  Controller,
  Delete,
  Query,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  ParseUUIDPipe
} from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiQuery, ApiTags } from "@nestjs/swagger";
import { AuditService } from "../audit/audit.service.js";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../common/validation/strict-validation-pipe.js";
import { PrismaService } from "../database/prisma.service.js";
import { PublicReadCacheService } from "../common/cache/public-read-cache.service.js";
import {
  CreateNavigationItemDto,
  DeleteNavigationItemDto,
  ReorderNavigationDto,
  UpdateNavigationItemDto
} from "./dto/navigation.dto.js";
import { NavigationService } from "./navigation.service.js";

@ApiTags("navigation")
@ApiBearerAuth()
@Controller("navigation")
export class NavigationController {
  private readonly service: NavigationService;
  constructor(
    @Inject(PrismaService) prisma: PrismaService,
    @Inject(AuditService) audit: AuditService,
    @Inject(PublicReadCacheService) cache: PublicReadCacheService
  ) {
    this.service = new NavigationService(prisma, audit, cache);
  }

  @Get()
  @RequirePermissions("navigation.read")
  list() {
    return this.service.list();
  }

  @Get("items/:id")
  @RequirePermissions("navigation.read")
  get(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.service.get(id);
  }

  @Post("items")
  @ApiBody({ type: CreateNavigationItemDto })
  @RequirePermissions("navigation.write")
  create(
    @Body(strictValidationPipe(CreateNavigationItemDto)) dto: CreateNavigationItemDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.service.create(dto, actor?.id);
  }

  @Patch("items/:id")
  @ApiBody({ type: UpdateNavigationItemDto })
  @RequirePermissions("navigation.write")
  update(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(strictValidationPipe(UpdateNavigationItemDto)) dto: UpdateNavigationItemDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.service.update(id, dto, actor?.id);
  }

  @Delete("items/:id")
  @ApiQuery({ name: "expectedVersion", type: Number })
  @RequirePermissions("navigation.write")
  remove(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Query(strictValidationPipe(DeleteNavigationItemDto)) dto: DeleteNavigationItemDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.service.remove(id, dto.expectedVersion, actor?.id);
  }

  @Patch("reorder")
  @ApiBody({ type: ReorderNavigationDto })
  @RequirePermissions("navigation.write")
  reorder(
    @Body(strictValidationPipe(ReorderNavigationDto)) dto: ReorderNavigationDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.service.reorder(dto, actor?.id);
  }
}
