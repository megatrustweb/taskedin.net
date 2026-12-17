import { Controller, Get, Header, Inject, Param, ValidationPipe } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { AppDownloadService } from "./app-download.service.js";
import { AppDownloadMetricsParamsDto } from "./dto/app-download.dto.js";

@ApiTags("cms-app-download-metrics")
@ApiBearerAuth()
@Controller("cms/app-download-metrics")
export class AppDownloadMetricsController {
  constructor(@Inject(AppDownloadService) private readonly appDownload: AppDownloadService) {}

  @Get(":subjectId")
  @Header("Cache-Control", "no-store")
  @RequirePermissions("app_download.read")
  metrics(
    @Param(
      new ValidationPipe({
        expectedType: AppDownloadMetricsParamsDto,
        forbidNonWhitelisted: true,
        transform: true,
        whitelist: true
      })
    )
    params: AppDownloadMetricsParamsDto
  ) {
    return this.appDownload.metrics(params.subjectId);
  }
}
