import { Module } from "@nestjs/common";

import { AppDownloadMetricsController } from "./app-download.metrics.controller.js";
import { AppDownloadPublicController } from "./app-download.public.controller.js";
import { AppDownloadService } from "./app-download.service.js";

@Module({
  controllers: [AppDownloadPublicController, AppDownloadMetricsController],
  providers: [AppDownloadService]
})
export class AppDownloadModule {}
