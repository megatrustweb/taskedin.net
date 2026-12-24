import { blockMetadata } from "@taskedin/shared-types-validation";
import { expect, it } from "vitest";
import { getWidgetEditorFields } from "./registry-core";

it("allows Enter in every registered section title and introduction with an editable text field", () => {
  const checked: string[] = [];
  const singleLine: string[] = [];
  for (const block of Object.keys(blockMetadata)) {
    const [, renderer, preset] = block.split(".");
    for (const field of getWidgetEditorFields(renderer, preset)) {
      if (field.target !== "content" || !/(title|description|heading)(override)?$/i.test(field.key))
        continue;
      checked.push(block + "." + field.key);
      if (!["textarea", "formattedText", "richText"].includes(field.kind))
        singleLine.push(block + "." + field.key);
    }
  }
  expect(checked.length).toBeGreaterThan(60);
  expect(singleLine).toEqual([]);
});
