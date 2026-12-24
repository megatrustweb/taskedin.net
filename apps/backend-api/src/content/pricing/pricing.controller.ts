import { Body, Controller, Delete, Get, Inject, Param, Patch, Post, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import {
  CurrentStaff,
  type AuthenticatedStaff
} from "../../common/decorators/current-staff.decorator.js";
import { RequirePermissions } from "../../common/decorators/permissions.decorator.js";
import { strictValidationPipe } from "../../common/validation/strict-validation-pipe.js";
import {
  PricingPlanDto,
  PricingModuleDeleteDto,
  PricingModuleDto,
  PricingVersionDto
} from "./pricing.dto.js";
import { PricingService } from "./pricing.service.js";

@ApiTags("content")
@ApiBearerAuth()
@Controller("content")
export class PricingController {
  constructor(@Inject(PricingService) private readonly pricing: PricingService) {}

  @Get("pricing-plans")
  @RequirePermissions("pricing.read")
  pricingPlans() {
    return this.pricing.pricingPlans();
  }

  @Get("pricing-plans/:id")
  @RequirePermissions("pricing.read")
  pricingPlan(@Param("id") id: string) {
    return this.pricing.pricingPlan(id);
  }

  @Post("pricing-plans")
  @RequirePermissions("pricing.write")
  createPricingPlan(
    @Body(strictValidationPipe(PricingPlanDto)) dto: PricingPlanDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.pricing.createPricingPlan(dto, actor?.id);
  }

  @Patch("pricing-plans/:id")
  @RequirePermissions("pricing.write")
  updatePricingPlan(
    @Param("id") id: string,
    @Body(strictValidationPipe(PricingPlanDto)) dto: PricingPlanDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.pricing.updatePricingPlan(id, dto, actor?.id);
  }

  @Delete("pricing-plans/:id")
  @RequirePermissions("pricing.write")
  deletePricingPlan(
    @Param("id") id: string,
    @Query(strictValidationPipe(PricingVersionDto)) query: PricingVersionDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.pricing.deletePricingPlan(id, query.updatedAt, actor?.id);
  }

  @Get("pricing-modules")
  @RequirePermissions("pricing.read")
  pricingModules() {
    return this.pricing.pricingModules();
  }

  @Get("pricing-modules/:id")
  @RequirePermissions("pricing.read")
  pricingModule(@Param("id") id: string) {
    return this.pricing.pricingModule(id);
  }

  @Post("pricing-modules")
  @RequirePermissions("pricing.write")
  createPricingModule(
    @Body(strictValidationPipe(PricingModuleDto)) dto: PricingModuleDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.pricing.createPricingModule(dto, actor?.id);
  }

  @Patch("pricing-modules/:id")
  @RequirePermissions("pricing.write")
  updatePricingModule(
    @Param("id") id: string,
    @Body(strictValidationPipe(PricingModuleDto)) dto: PricingModuleDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.pricing.updatePricingModule(id, dto, actor?.id);
  }

  @Get("pricing-modules/:id/usage")
  @RequirePermissions("pricing.read")
  pricingModuleUsage(@Param("id") id: string, @CurrentStaff() actor?: AuthenticatedStaff) {
    return this.pricing.pricingModuleUsage(id, actor?.permissions);
  }

  @Delete("pricing-modules/:id")
  @RequirePermissions("pricing.write")
  deletePricingModule(
    @Param("id") id: string,
    @Query(strictValidationPipe(PricingModuleDeleteDto)) query: PricingModuleDeleteDto,
    @CurrentStaff() actor?: AuthenticatedStaff
  ) {
    return this.pricing.deletePricingModule(
      id,
      query.updatedAt,
      actor?.id,
      query.usageVersion,
      actor?.permissions
    );
  }

  // Existing blocks can import the legacy rows. All edits use the owner section's mutation.
  @Get("pricing-comparison-rows")
  @RequirePermissions("pricing.read")
  pricingComparisonRows() {
    return this.pricing.pricingComparisonRows();
  }
}
