import { Module } from "@nestjs/common";
import { MEDIA_STORAGE, createMediaStorage } from "@taskedin/media";
import { AuditModule } from "../audit/audit.module.js";
import { MediaController } from "./media.controller.js";
import { BACKEND_REPOSITORY_ROOT } from "./local-media-paths.js";
import { MediaService } from "./media.service.js";
import { UploadPolicyService } from "../system/upload-policy.js";
import { MediaUploadCleanupInterceptor, MediaUploadTempLifecycle } from "./media-upload-temp.js";

@Module({
  imports: [AuditModule],
  controllers: [MediaController],
  exports: [MEDIA_STORAGE, MediaService, UploadPolicyService],
  providers: [
    {
      provide: MEDIA_STORAGE,
      useFactory: () =>
        createMediaStorage({
          environment: process.env,
          repositoryRoot: BACKEND_REPOSITORY_ROOT
        })
    },
    MediaUploadCleanupInterceptor,
    UploadPolicyService,
    MediaUploadTempLifecycle,
    MediaService
  ]
})
export class MediaModule {}
