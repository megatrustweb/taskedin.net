import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DatabaseModule } from "../database/database.module.js";
import { OdooModule } from "../odoo/odoo.module.js";
import { PublicController } from "./public.controller.js";
import { PublicCustomCodeController } from "./public-custom-code.controller.js";
import { PublicCustomCodeService } from "./public-custom-code.service.js";
import { PublicPopupService } from "./public-popup.service.js";
import { PublicService } from "./public.service.js";
import { PublicRouteResolutionController } from "./public-route-resolution.controller.js";
import { PublicRouteResolutionService } from "./public-route-resolution.service.js";
import { PublicWarmupController } from "./public-warmup.controller.js";
import { PublicWarmupManifestService } from "./public-warmup-manifest.service.js";
import { CaptchaVerifier } from "./captcha/captcha-verifier.js";
import { captchaForPolicy } from "./captcha/captcha-policy.js";
import { PrismaService } from "../database/prisma.service.js";

@Module({
  imports: [DatabaseModule, OdooModule],
  controllers: [
    PublicController,
    PublicCustomCodeController,
    PublicRouteResolutionController,
    PublicWarmupController
  ],
  providers: [
    {
      provide: CaptchaVerifier,
      inject: [ConfigService, PrismaService],
      useFactory: (config: ConfigService, db: PrismaService) =>
        captchaForPolicy(
          config,
          async () =>
            (
              await db.systemSecurityPolicy.findUnique({
                where: { id: "default" },
                select: { captchaRequired: true }
              })
            )?.captchaRequired === true
        )
    },
    PublicCustomCodeService,
    PublicPopupService,
    PublicService,
    PublicRouteResolutionService,
    PublicWarmupManifestService
  ]
})
export class PublicModule {}
