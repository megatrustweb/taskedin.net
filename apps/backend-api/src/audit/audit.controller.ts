import { Controller, Get, Inject, Param, Query, ValidationPipe } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { AuditService } from "./audit.service.js";
import { AuditIdParamDto, ListAuditQueryDto } from "./dto/audit.dto.js";

const listPipe = new ValidationPipe({
  expectedType: ListAuditQueryDto,
  forbidNonWhitelisted: true,
  transform: true,
  whitelist: true
});
@ApiTags("audit")
@ApiBearerAuth()
@Controller("audit-logs")
export class AuditController {
  constructor(@Inject(AuditService) private readonly audit: AuditService) {}

  @Get()
  @RequirePermissions("audit.read")
  list(@Query(listPipe) query: ListAuditQueryDto) {
    return this.audit.list(query);
  }

  @Get(":id")
  @RequirePermissions("audit.read")
  get(
    @Param(
      new ValidationPipe({
        expectedType: AuditIdParamDto,
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true
      })
    )
    params: AuditIdParamDto
  ) {
    return this.audit.get(params.id);
  }
}
