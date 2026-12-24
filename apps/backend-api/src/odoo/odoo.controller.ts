import {
  Body,
  Controller,
  Get,
  Header,
  Inject,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import { TrustedAdminOriginGuard } from "../auth/trusted-admin-origin.guard.js";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../common/decorators/permissions.decorator.js";
import { PrismaService } from "../database/prisma.service.js";
import { logDetail, logPage } from "./odoo-log-query.js";
import { currentPolicy } from "./odoo-policy.js";
import { OdooService } from "./odoo.service.js";

async function settingsView(input: ReturnType<typeof currentPolicy>) {
  const {
    enabled,
    version,
    routes,
    mapping,
    mode,
    liveActive,
    dedupeMinutes,
    repeatHours,
    popupCampaignIds,
    maxAttempts,
    backoffMs
  } = await input;
  return {
    enabled,
    version,
    routes,
    mapping,
    mode,
    liveActive,
    dedupeMinutes,
    repeatHours,
    popupCampaignIds,
    maxAttempts,
    backoffMs
  };
}
@ApiTags("odoo")
@ApiBearerAuth()
@Controller("odoo")
export class OdooController {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(OdooService) private readonly odoo: OdooService
  ) {}

  @Get("campaigns")
  @Header("Cache-Control", "no-store")
  @RequirePermissions("odoo.read", "odoo.configure")
  async campaigns() {
    const rows = await this.prisma.popupCampaign.findMany({
      where: { kind: "CONTACT_FORM" },
      select: { id: true, nameAr: true, nameEn: true },
      orderBy: [{ nameEn: "asc" }, { id: "asc" }]
    });
    return {
      items: rows.map(({ id, nameAr, nameEn }) => ({
        id,
        name: [...new Set([nameEn, nameAr].filter(Boolean))].join(" / ")
      }))
    };
  }

  @Get("settings")
  @Header("Cache-Control", "no-store")
  @RequirePermissions("odoo.read")
  settings() {
    return settingsView(currentPolicy(this.prisma));
  }

  @Patch("settings")
  @Throttle({ default: { limit: 6, ttl: 60000 } })
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("odoo.read", "odoo.configure")
  configure(@Body() body: unknown, @CurrentStaff() actor: AuthenticatedStaff) {
    return settingsView(this.odoo.configure(body, actor.id));
  }

  @Post("simulate")
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("odoo.read", "odoo.configure")
  @Throttle({ default: { limit: 6, ttl: 60_000 } })
  simulate(@Body() body: unknown, @CurrentStaff() actor: AuthenticatedStaff) {
    return this.odoo.simulate(body, actor.id);
  }

  @Get("sync-logs")
  @Header("Cache-Control", "no-store")
  @RequirePermissions("odoo.read")
  logs(@Query() query: unknown) {
    return logPage(this.prisma, query);
  }

  @Get("sync-logs/:id")
  @Header("Cache-Control", "no-store")
  @RequirePermissions("odoo.read")
  log(@Param("id", ParseUUIDPipe) id: string) {
    return logDetail(this.prisma, id);
  }

  @Post("sync-logs/:id/retry")
  @UseGuards(TrustedAdminOriginGuard)
  @RequirePermissions("odoo.read", "odoo.retry")
  @Throttle({ default: { limit: 12, ttl: 60_000 } })
  retry(
    @Param("id", ParseUUIDPipe) id: string,
    @Body() body: unknown,
    @CurrentStaff() actor: AuthenticatedStaff
  ) {
    return this.odoo.retry(id, body, actor.id);
  }
}
