import { Controller, Get, Inject, Query, ValidationPipe } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { DashboardService } from "./dashboard.service.js";
import { DashboardOverviewQueryDto } from "./dto/dashboard.dto.js";

@ApiTags("dashboard")
@ApiBearerAuth()
@Controller("dashboard")
export class DashboardController {
  constructor(@Inject(DashboardService) private readonly dashboard: DashboardService) {}

  @Get("overview")
  overview(
    @Query(
      new ValidationPipe({
        expectedType: DashboardOverviewQueryDto,
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true
      })
    )
    query: DashboardOverviewQueryDto,
    @CurrentStaff() staff?: AuthenticatedStaff
  ) {
    return this.dashboard.overview(staff?.permissions ?? [], query.range);
  }
}
