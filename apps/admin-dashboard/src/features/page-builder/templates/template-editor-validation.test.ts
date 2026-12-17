import { describe, expect, it } from "vitest";

import { ApiClientError } from "../../../lib/api-client";
import { createAdminTranslator } from "../../../i18n/translator";
import { mapCompositionFailure } from "../composition-editor/composition-issues";
import { templateSectionToEditor } from "./template-composition-editor";
import {
  mapTemplateEditorFailure,
  templateMetadataIsDirty,
  validateTemplateMetadata
} from "./template-editor-validation";
import type { TemplateMetadataValue } from "./template-metadata-form";
import type { TemplateSection } from "../types";

const translator = createAdminTranslator("en");
const metadata: TemplateMetadataValue = {
  key: "campaign",
  nameAr: "حملة",
  nameEn: "Campaign",
  descriptionAr: "وصف",
  descriptionEn: "Description",
  purpose: "STANDARD"
};

const section: TemplateSection = {
  id: "section-1",
  templateId: "template-1",
  blockDefinitionId: "block-1",
  contentAr: { title: "عنوان" },
  contentEn: { title: "Title" },
  config: {},
  ordering: 0,
  status: "ACTIVE",
  isRequired: false,
  version: 1,
  blockDefinition: {
    id: "block-1",
    key: "home.hero.homeHeroV2",
    nameAr: "واجهة",
    nameEn: "Hero",
    category: "hero",
    styleKey: "homeHeroV2",
    status: "ACTIVE",
    rendererDefinitionId: "renderer-1",
    renderer: { key: "hero", schema: {} }
  }
};

describe("Template editor validation", () => {
  it("reports the hidden Arabic name as an actionable localized field", () => {
    expect(validateTemplateMetadata({ ...metadata, nameAr: "" }, translator)).toContainEqual(
      expect.objectContaining({
        code: "REQUIRED",
        fieldId: "template-name",
        fieldPath: "nameAr",
        language: "ar"
      })
    );
  });

  it("maps duplicate keys and immutable system fields to their controls", () => {
    const duplicate = mapTemplateEditorFailure(
      new ApiClientError("duplicate", 409, {
        code: "TEMPLATE_KEY_EXISTS",
        fields: { key: true }
      }),
      translator
    );
    const lockedKey = mapTemplateEditorFailure(
      new ApiClientError("locked", 409, { code: "SYSTEM_TEMPLATE_KEY_IMMUTABLE" }),
      translator
    );
    const lockedPurpose = mapTemplateEditorFailure(
      new ApiClientError("locked", 409, { code: "TEMPLATE_PURPOSE_IMMUTABLE" }),
      translator
    );

    expect(duplicate.issues[0]).toMatchObject({
      code: "TEMPLATE_KEY_EXISTS",
      fieldId: "template-key",
      fieldPath: "key"
    });
    expect(lockedKey.issues[0]).toMatchObject({ fieldId: "template-key", fieldPath: "key" });
    expect(lockedPurpose.issues[0]).toMatchObject({
      fieldId: "template-purpose",
      fieldPath: "purpose"
    });
  });

  it("becomes clean again when metadata is reverted to its saved baseline", () => {
    expect(templateMetadataIsDirty({ ...metadata, nameEn: "Campaign 2" }, metadata)).toBe(true);
    expect(templateMetadataIsDirty({ ...metadata }, metadata)).toBe(false);
  });

  it("maps a Template Section path into its localized inspector field", () => {
    const failure = mapCompositionFailure(
      new ApiClientError("invalid", 400, {
        issues: [{ code: "REQUIRED", path: "contentAr.title", sectionId: "section-1" }]
      }),
      templateSectionToEditor(section),
      translator
    );

    expect(failure.issues[0]).toMatchObject({
      fieldId: "widget-title",
      language: "ar",
      panel: "content",
      sectionId: "section-1"
    });
  });
});
