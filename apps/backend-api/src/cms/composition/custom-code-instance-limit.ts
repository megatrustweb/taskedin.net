import { BadRequestException } from "@nestjs/common";
import type { Prisma } from "@taskedin/database/client";
import {
  CUSTOM_CODE_MAX_INSTANCES,
  CUSTOM_CODE_RENDERER_KEY
} from "@taskedin/shared-types-validation";

export type CustomCodeOwner =
  | { ownerType: "page"; ownerId: string }
  | { ownerType: "template"; ownerId: string };

export async function assertCustomCodeInstanceLimit(
  transaction: Prisma.TransactionClient,
  owner: CustomCodeOwner
): Promise<void> {
  const count =
    owner.ownerType === "page"
      ? await transaction.pageWidget.count({
          where: {
            pageId: owner.ownerId,
            status: "ACTIVE",
            widgetDefinition: { key: CUSTOM_CODE_RENDERER_KEY }
          }
        })
      : await transaction.templateSection.count({
          where: {
            templateId: owner.ownerId,
            status: "ACTIVE",
            blockDefinition: {
              widgetDefinition: { key: CUSTOM_CODE_RENDERER_KEY }
            }
          }
        });

  if (count > CUSTOM_CODE_MAX_INSTANCES) {
    throw new BadRequestException({
      code: "CUSTOM_CODE_INSTANCE_LIMIT",
      message: `An owner can contain at most ${CUSTOM_CODE_MAX_INSTANCES} active custom-code sections.`,
      maximum: CUSTOM_CODE_MAX_INSTANCES,
      ownerType: owner.ownerType,
      ownerId: owner.ownerId
    });
  }
}
