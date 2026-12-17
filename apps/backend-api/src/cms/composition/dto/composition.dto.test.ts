import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";
import { describe, expect, it } from "vitest";
import { AddPageSectionDto } from "../../pages/dto/pages.dto.js";

import {
  AddTemplateSectionDto,
  ReorderSectionsDto,
  SetSectionVisibilityDto,
  UpdateOwnedSectionDto
} from "./composition.dto.js";

const firstId = "11111111-1111-4111-8111-111111111111";
const secondId = "22222222-2222-4222-8222-222222222222";

describe("Composition command DTOs", () => {
  it("accepts only the three optional feature layout values for page and template additions", async () => {
    for (const dto of [AddPageSectionDto, AddTemplateSectionDto]) {
      const check = (featureDetailLayout: unknown) =>
        validate(
          plainToInstance(dto, {
            blockDefinitionId: firstId,
            expectedOwnerVersion: 1,
            featureDetailLayout
          }),
          { whitelist: true, forbidNonWhitelisted: true }
        );
      for (const valid of [undefined, "v1", "v2", "v3"])
        await expect(check(valid)).resolves.toHaveLength(0);
      for (const invalid of [null, [], {}, 2, "V1", "v4", ""]) {
        await expect(check(invalid)).resolves.toMatchObject([{ property: "featureDetailLayout" }]);
      }
    }
  });

  it("accepts explicit owner and section version preconditions", async () => {
    const add = plainToInstance(AddTemplateSectionDto, {
      blockDefinitionId: firstId,
      expectedOwnerVersion: 2
    });
    const update = plainToInstance(UpdateOwnedSectionDto, {
      contentAr: { title: "العنوان" },
      contentEn: { title: "Title" },
      config: null,
      expectedOwnerVersion: 2,
      expectedVersion: 3
    });

    await expect(validate(add)).resolves.toHaveLength(0);
    await expect(validate(update)).resolves.toHaveLength(0);
  });

  it("rejects invalid visibility and non-positive versions", async () => {
    const dto = plainToInstance(SetSectionVisibilityDto, {
      visible: "false",
      expectedOwnerVersion: 0,
      expectedSectionVersion: 0
    });

    expect((await validate(dto)).map((error) => error.property)).toEqual(
      expect.arrayContaining(["visible", "expectedOwnerVersion", "expectedSectionVersion"])
    );
  });

  it("validates reorder entries as UUIDs with non-negative positions", async () => {
    const valid = plainToInstance(ReorderSectionsDto, {
      sections: [
        { id: firstId, ordering: 1 },
        { id: secondId, ordering: 0 }
      ],
      expectedOwnerVersion: 4
    });
    const invalid = plainToInstance(ReorderSectionsDto, {
      sections: [{ id: "bad", ordering: -1 }],
      expectedOwnerVersion: 0
    });

    await expect(validate(valid)).resolves.toHaveLength(0);
    expect((await validate(invalid)).map((error) => error.property)).toEqual(
      expect.arrayContaining(["sections", "expectedOwnerVersion"])
    );
  });
});
