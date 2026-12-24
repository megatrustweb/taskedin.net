import { Body, Controller, Get, Header, Inject, Patch, Post, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { ConnectionService } from "./connection.service.js";

@ApiTags("odoo")
@ApiBearerAuth()
@Controller("odoo/connection")
export class ConnectionController {
  constructor(@Inject(ConnectionService) private readonly service: ConnectionService) {}
  @Get()
  @RequirePermissions("odoo.read")
  @Header("Cache-Control", "private, no-store")
  read(@CurrentStaff() staff: AuthenticatedStaff) {
    return this.service.view(
      staff.permissions.includes("odoo.credentials.manage"),
      staff.permissions.includes("odoo.activate")
    );
  }

  @Patch()
  @UseGuards(TrustedAdminOriginGuard)
  @Header("Cache-Control", "private, no-store")
  @Throttle({ default: { limit: 4, ttl: 60000 } })
  @RequirePermissions("odoo.read", "odoo.credentials.manage")
  async save(@Body() body: unknown, @CurrentStaff() staff: AuthenticatedStaff) {
    await this.service.save(body, staff.id, staff.permissions.includes("odoo.activate"));
    return this.read(staff);
  }

  @Post("test")
  @UseGuards(TrustedAdminOriginGuard)
  @Header("Cache-Control", "private, no-store")
  @Throttle({ default: { limit: 4, ttl: 60000 } })
  @RequirePermissions("odoo.read", "odoo.connection.test")
  async test(@Body() body: unknown, @CurrentStaff() staff: AuthenticatedStaff) {
    await this.service.test(body, staff.id, staff.permissions.includes("odoo.credentials.manage"));
    return this.read(staff);
  }

  @Post("refresh")
  @UseGuards(TrustedAdminOriginGuard)
  @Header("Cache-Control", "private, no-store")
  @Throttle({ default: { limit: 3, ttl: 60000 } })
  @RequirePermissions("odoo.read", "odoo.credentials.manage", "odoo.connection.test")
  async renew(@Body() body: unknown, @CurrentStaff() staff: AuthenticatedStaff) {
    await this.service.renew(body, staff.id);
    return this.read(staff);
  }

  @Post("activation")
  @UseGuards(TrustedAdminOriginGuard)
  @Header("Cache-Control", "private, no-store")
  @Throttle({ default: { limit: 4, ttl: 60000 } })
  @RequirePermissions("odoo.read", "odoo.activate")
  async activate(@Body() body: unknown, @CurrentStaff() staff: AuthenticatedStaff) {
    await this.service.activate(body, staff.id);
    return this.read(staff);
  }
}
