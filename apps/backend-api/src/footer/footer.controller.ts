import { Body, Controller, Get, Inject, Param, Patch, Post, ParseUUIDPipe } from "@nestjs/common";
import { ApiBearerAuth, ApiBody, ApiTags } from "@nestjs/swagger";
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
  CreateFooterSectionDto,
  ReorderFooterDto,
  UpdateFooterSectionDto
} from "./dto/footer.dto.js";
import { FooterService } from "./footer.service.js";

@ApiTags("footer")
@ApiBearerAuth()
@Controller("footer")
export class FooterController {
  private readonly service: FooterService;
  constructor(
    @Inject(PrismaService) prisma: PrismaService,
    @Inject(AuditService) audit: AuditService,
    @Inject(PublicReadCacheService) cache: PublicReadCacheService
  ) {
    this.service = new FooterService(prisma, audit, cache);
  }

  @Get()
  @RequirePermissions("navigation.read")
  list() {
    return this.service.list();
  }

  @Get("sections/:id")
  @RequirePermissions("navigation.read")
  get(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.service.get(id);
  }

  @Post("sections")
  @ApiBody({ type: CreateFooterSectionDto })
  @RequirePermissions("navigation.write")
  create(
    @Body(strictValidationPipe(CreateFooterSectionDto)) dto: CreateFooterSectionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.service.create(dto, actor?.id);
  }

  @Patch("sections/:id")
  @ApiBody({ type: UpdateFooterSectionDto })
  @RequirePermissions("navigation.write")
  update(
    @Param("id", new ParseUUIDPipe()) id: string,
    @Body(strictValidationPipe(UpdateFooterSectionDto)) dto: UpdateFooterSectionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.service.update(id, dto, actor?.id);
  }

  @Patch("reorder")
  @ApiBody({ type: ReorderFooterDto })
  @RequirePermissions("navigation.write")
  reorder(
    @Body(strictValidationPipe(ReorderFooterDto)) dto: ReorderFooterDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.service.reorder(dto, actor?.id);
  }
}
