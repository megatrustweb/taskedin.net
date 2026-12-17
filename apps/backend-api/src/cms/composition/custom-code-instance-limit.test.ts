import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";

import { CUSTOM_CODE_MAX_INSTANCES } from "@taskedin/shared-types-validation";
import { assertCustomCodeInstanceLimit } from "./custom-code-instance-limit.js";

describe("assertCustomCodeInstanceLimit", () => {
  it.each([0, 1, 2, 3])("accepts %i active custom-code Page sections", async (count) => {
    const transaction = { pageWidget: { count: vi.fn().mockResolvedValue(count) } };

    await expect(
      assertCustomCodeInstanceLimit(transaction as never, {
        ownerType: "page",
        ownerId: "page-1"
      })
    ).resolves.toBeUndefined();
    expect(transaction.pageWidget.count).toHaveBeenCalledWith({
      where: {
        pageId: "page-1",
        status: "ACTIVE",
        widgetDefinition: { key: "custom_code" }
      }
    });
  });

  it("counts only active custom-code Template sections through the renderer relation", async () => {
    const transaction = { templateSection: { count: vi.fn().mockResolvedValue(3) } };

    await assertCustomCodeInstanceLimit(transaction as never, {
      ownerType: "template",
      ownerId: "template-1"
    });

    expect(transaction.templateSection.count).toHaveBeenCalledWith({
      where: {
        templateId: "template-1",
        status: "ACTIVE",
        blockDefinition: { widgetDefinition: { key: "custom_code" } }
      }
    });
  });

  it.each(["page", "template"] as const)(
    "rejects a fourth active custom-code %s section with stable safe details",
    async (ownerType) => {
      const count = vi.fn().mockResolvedValue(CUSTOM_CODE_MAX_INSTANCES + 1);
      const transaction =
        ownerType === "page" ? { pageWidget: { count } } : { templateSection: { count } };

      try {
        await assertCustomCodeInstanceLimit(transaction as never, {
          ownerType,
          ownerId: `${ownerType}-1`
        });
        throw new Error("Expected instance limit rejection.");
      } catch (error) {
        expect(error).toBeInstanceOf(BadRequestException);
        expect((error as BadRequestException).getResponse()).toEqual({
          code: "CUSTOM_CODE_INSTANCE_LIMIT",
          message: "An owner can contain at most 3 active custom-code sections.",
          maximum: 3,
          ownerType,
          ownerId: `${ownerType}-1`
        });
      }
    }
  );
});
