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
import { comparisonData, guardModuleRemoval, moduleData } from "./pricing-catalog-policy.js";
import { preparePlan } from "./pricing-plan-policy.js";
import type { PricingComparisonRowDto, PricingModuleDto, PricingPlanDto } from "./pricing.dto.js";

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
  pricing_module: "PricingModule",
  pricing_comparison_row: "PricingComparisonRow"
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

  deletePricingModule(id: string, updatedAt: string, actorId?: string) {
    return this.write(actorId, "pricing_module", "delete", async (tx) => {
      const where = version(id, updatedAt);
      await guardModuleRemoval(tx, id);
      await tx.pricingModule.delete({ where: { ...where, plans: { none: {} } } });
      return { id, deleted: true };
    });
  }

  pricingComparisonRows() {
    return this.prisma.pricingComparisonRow.findMany({
      orderBy: [{ ordering: "asc" }, { id: "asc" }]
    });
  }

  pricingComparisonRow(id: string) {
    return this.prisma.pricingComparisonRow.findUnique({ where: { id } });
  }

  createPricingComparisonRow(dto: PricingComparisonRowDto, actorId?: string) {
    return this.write(actorId, "pricing_comparison_row", "create", async (tx) => {
      if ((await tx.pricingComparisonRow.count()) >= 500) {
        throw new BadRequestException("Pricing supports at most 500 comparison rows.");
      }
      return tx.pricingComparisonRow.create({ data: await comparisonData(tx, dto) });
    });
  }

  updatePricingComparisonRow(id: string, dto: PricingComparisonRowDto, actorId?: string) {
    return this.write(actorId, "pricing_comparison_row", "update", async (tx) => {
      const where = version(id, dto.updatedAt);
      const previous = await tx.pricingComparisonRow.findUnique({ where: { id } });
      if (!previous) throw new NotFoundException("Pricing comparison row was not found.");
      return tx.pricingComparisonRow.update({
        where,
        data: await comparisonData(tx, dto, previous.values)
      });
    });
  }

  deletePricingComparisonRow(id: string, updatedAt: string, actorId?: string) {
    return this.write(actorId, "pricing_comparison_row", "delete", async (tx) => {
      await tx.pricingComparisonRow.delete({ where: version(id, updatedAt) });
      return { id, deleted: true };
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
