import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException
} from "@nestjs/common";
import { Prisma } from "@taskedin/database/client";
import { AuditService } from "../../audit/audit.service.js";
import { PrismaService } from "../../database/prisma.service.js";
import { moduleData } from "./pricing-catalog-policy.js";
import { guardModuleRemoval, moduleUsage } from "./pricing-module-usage.js";
import { preparePlan } from "./pricing-plan-policy.js";
import type { PricingModuleDto, PricingPlanDto } from "./pricing.dto.js";

const planIncludes = {
  modules: {
    orderBy: [{ pricingModule: { ordering: "asc" } }, { pricingModuleId: "asc" }],
    include: { pricingModule: true }
  }
} satisfies Prisma.PricingPlanInclude;

function version(id: string, updatedAt?: string) {
  if (!updatedAt || !Number.isFinite(Date.parse(updatedAt))) {
    throw new BadRequestException("The original pricing record version is required.");
  }
  return { id, updatedAt: new Date(updatedAt) };
}

const entities = {
  pricing_plan: "PricingPlan",
  pricing_module: "PricingModule"
};

@Injectable()
export class PricingService {
  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(AuditService) private readonly audit: AuditService
  ) {}

  pricingPlans() {
    return this.prisma.pricingPlan.findMany({
      include: planIncludes,
      orderBy: [{ ordering: "asc" }, { id: "asc" }]
    });
  }

  pricingPlan(id: string) {
    return this.prisma.pricingPlan.findUnique({ where: { id }, include: planIncludes });
  }

  createPricingPlan(dto: PricingPlanDto, actorId?: string) {
    return this.savePlan(dto, actorId);
  }

  updatePricingPlan(id: string, dto: PricingPlanDto, actorId?: string) {
    return this.savePlan(dto, actorId, id);
  }

  private savePlan(dto: PricingPlanDto, actorId?: string, id?: string) {
    return this.write(actorId, "pricing_plan", id ? "update" : "create", async (tx) => {
      const where = id ? version(id, dto.updatedAt) : undefined;
      const previous = where ? await tx.pricingPlan.findUnique({ where: { id } }) : undefined;
      if (where && !previous) throw new NotFoundException("Pricing plan was not found.");
      const data = await preparePlan(tx, dto, previous ?? undefined);
      if (dto.isMostPopular) {
        await tx.pricingPlan.updateMany({
          where: { isMostPopular: true, ...(id ? { id: { not: id } } : {}) },
          data: { isMostPopular: false }
        });
      }
      const modules = dto.moduleIds?.map((pricingModuleId) => ({ pricingModuleId }));
      if (where) {
        return tx.pricingPlan.update({
          where,
          data: {
            ...data,
            modules:
              modules &&
              (modules.length
                ? {
                    deleteMany: { pricingModuleId: { notIn: dto.moduleIds } },
                    createMany: { data: modules, skipDuplicates: true }
                  }
                : { deleteMany: {} })
          },
          include: planIncludes
        });
      }
      return tx.pricingPlan.create({
        data: { ...data, modules: modules?.length ? { create: modules } : undefined },
        include: planIncludes
      });
    });
  }

  deletePricingPlan(id: string, updatedAt: string, actorId?: string) {
    return this.write(actorId, "pricing_plan", "delete", async (tx) => {
      const { key } = await tx.pricingPlan.delete({
        where: version(id, updatedAt),
        select: { key: true }
      });
      // Old global comparison cells were keyed by slug. A new plan may reuse it.
      // Block-local cells use immutable IDs and are filtered on read.
      await tx.$executeRaw`
        UPDATE "PricingComparisonRow"
        SET "values" = "values" #- ARRAY['cells', ${key}]::text[], "updatedAt" = CURRENT_TIMESTAMP
        WHERE jsonb_typeof("values" -> 'cells') = 'object' AND ("values" -> 'cells') ? ${key}
      `;
      return { id, deleted: true };
    });
  }

  pricingModules() {
    return this.prisma.pricingModule.findMany({ orderBy: [{ ordering: "asc" }, { id: "asc" }] });
  }

  pricingModule(id: string) {
    return this.prisma.pricingModule.findUnique({ where: { id } });
  }

  createPricingModule(dto: PricingModuleDto, actorId?: string) {
    return this.write(actorId, "pricing_module", "create", async (tx) => {
      if ((await tx.pricingModule.count()) >= 100) {
        throw new BadRequestException("Pricing supports at most 100 modules.");
      }
      return tx.pricingModule.create({ data: await moduleData(tx, dto) });
    });
  }

  updatePricingModule(id: string, dto: PricingModuleDto, actorId?: string) {
    return this.write(actorId, "pricing_module", "update", async (tx) =>
      tx.pricingModule.update({
        where: version(id, dto.updatedAt),
        data: await moduleData(tx, dto)
      })
    );
  }

  async pricingModuleUsage(id: string, permissions?: readonly string[]) {
    const item = await this.prisma.pricingModule.findUnique({
      where: { id },
      select: { id: true }
    });
    if (!item) throw new NotFoundException("Pricing module was not found.");
    return moduleUsage(this.prisma, id, permissions);
  }

  deletePricingModule(
    id: string,
    updatedAt: string,
    actorId?: string,
    usageVersion?: string,
    permissions?: readonly string[]
  ) {
    return this.write(actorId, "pricing_module", "delete", async (tx) => {
      const where = version(id, updatedAt);
      const plans = await guardModuleRemoval(tx, id, usageVersion, permissions);
      await tx.pricingModule.delete({
        where: plans.length ? where : { ...where, plans: { none: {} } }
      });
      // FK cascade removed the assignments. Reject stale editors holding the old membership.
      if (plans.length) {
        await tx.pricingPlan.updateMany({
          where: { id: { in: plans.map((plan) => plan.id) } },
          data: { updatedAt: new Date() }
        });
      }
      return { id, deleted: true };
    });
  }

  pricingComparisonRows() {
    return this.prisma.pricingComparisonRow.findMany({
      orderBy: [{ ordering: "asc" }, { id: "asc" }]
    });
  }

  private async write<T extends { id: string }>(
    actorId: string | undefined,
    entity: keyof typeof entities,
    action: "create" | "update" | "delete",
    operation: (tx: Prisma.TransactionClient) => Promise<T>
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(
        async (tx) => {
          const result = await operation(tx);
          await this.audit.write(
            {
              actorId,
              action: `${entity}.${action}`,
              entityType: entities[entity],
              entityId: result.id
            },
            tx
          );
          return result;
        },
        // Module deletion reads memberships after taking the parent lock, including
        // links committed while waiting. Other mutations serialize count checks.
        {
          isolationLevel:
            entity === "pricing_module" && action === "delete" ? "ReadCommitted" : "Serializable"
        }
      );
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002")
          throw new ConflictException("This pricing key is already in use.");
        if (["P2025", "P2034", "P2003"].includes(error.code)) {
          throw new ConflictException("Pricing data changed. Refresh and try again.");
        }
      }
      throw error;
    }
  }
}
