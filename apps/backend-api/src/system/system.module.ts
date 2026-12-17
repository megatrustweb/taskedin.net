import { Module, type MiddlewareConsumer, type NestModule } from "@nestjs/common";
import { MediaModule } from "../media/media.module.js";
import { OdooModule } from "../odoo/odoo.module.js";
import { SystemController } from "./system.controller.js";
import { OperationMonitor } from "./operation-monitor.js";

@Module({ imports: [MediaModule, OdooModule], controllers: [SystemController] })
export class SystemModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(OperationMonitor).forRoutes("{*path}");
  }
}
