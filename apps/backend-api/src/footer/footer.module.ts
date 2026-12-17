import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";
import { FooterController } from "./footer.controller.js";

@Module({ imports: [AuditModule], controllers: [FooterController] })
export class FooterModule {}
