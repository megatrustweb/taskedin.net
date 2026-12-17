import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { NavigationController } from "./navigation.controller.js";

@Module({ imports: [AuditModule], controllers: [NavigationController] })
export class NavigationModule {}
