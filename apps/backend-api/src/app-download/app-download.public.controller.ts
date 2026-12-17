import { Controller, Get, Header, Headers, Inject, Param, ValidationPipe } from "@nestjs/common";
import { ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

import { Public } from "../common/decorators/permissions.decorator.js";
import { AppDownloadService } from "./app-download.service.js";
import { PublicAppDownloadParamsDto } from "./dto/app-download.dto.js";

const publicParamsPipe = new ValidationPipe({
  expectedType: PublicAppDownloadParamsDto,
  forbidNonWhitelisted: true,
  transform: true,
  whitelist: true
});

@ApiTags("public-app-download")
@Public()
@Throttle({
  default: {
    // The trusted public gateway owns caller-aware limits. This is an aggregate
    // service ceiling for the server-to-server scan and chooser requests.
    limit: () => Number(process.env.APP_DOWNLOAD_BACKEND_RATE_LIMIT_LIMIT ?? 1000),
    ttl: () => Number(process.env.APP_DOWNLOAD_BACKEND_RATE_LIMIT_TTL ?? 60) * 1000
  }
})
@Controller("public/app-download")
export class AppDownloadPublicController {
  constructor(@Inject(AppDownloadService) private readonly appDownload: AppDownloadService) {}

  @Get(":pageWidgetId/scan")
  @Header("Cache-Control", "no-store")
  scan(
    @Param(publicParamsPipe) params: PublicAppDownloadParamsDto,
    @Headers("user-agent") userAgent?: string
  ) {
    return this.appDownload.scan(params.pageWidgetId, userAgent);
  }

  @Get(":pageWidgetId/options")
  @Header("Cache-Control", "no-store")
  options(@Param(publicParamsPipe) params: PublicAppDownloadParamsDto) {
    return this.appDownload.options(params.pageWidgetId);
  }
}
