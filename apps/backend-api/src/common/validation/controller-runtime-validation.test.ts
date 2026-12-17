import "reflect-metadata";
import { describe, expect, it } from "vitest";
import { BlocksController } from "../../cms/blocks/blocks.controller.js";
import { UpdateBlockDefaultsDto } from "../../cms/blocks/dto/blocks.dto.js";
import {
  AddTemplateSectionDto,
  ReorderSectionsDto,
  SectionVersionPreconditionsDto,
  SetSectionVisibilityDto,
  UpdateOwnedSectionDto
} from "../../cms/composition/dto/composition.dto.js";
import {
  AddPageSectionDto,
  ApplyPageTemplateDto,
  BulkPageStatusDto,
  CreatePageDto,
  PageSectionVersionDto,
  ReorderPageSectionsDto,
  SetPageSectionVisibilityDto,
  UpdatePageDto,
  UpdatePageSectionDto
} from "../../cms/pages/dto/pages.dto.js";
import { PagesController } from "../../cms/pages/pages.controller.js";
import {
  CheckPopupTargetConflictsDto,
  WritePopupTypeDefaultsDto,
  CreatePopupDto,
  DuplicatePopupDto,
  PopupVersionDto,
  UpdatePopupDto
} from "../../cms/popups/dto/popups.dto.js";
import { PopupsController } from "../../cms/popups/popups.controller.js";
import {
  CreateTemplateDto,
  DuplicateTemplateDto,
  SetTemplateStatusDto,
  UpdateTemplateDto
} from "../../cms/templates/dto/templates.dto.js";
import { TemplatesController } from "../../cms/templates/templates.controller.js";
import {
  CreateNavigationItemDto,
  ReorderNavigationDto,
  UpdateNavigationItemDto
} from "../../navigation/dto/navigation.dto.js";
import { NavigationController } from "../../navigation/navigation.controller.js";
import { CreateRoleDto, DeleteRoleDto, UpdateRoleDto } from "../../roles/dto/roles.dto.js";
import { RolesController } from "../../roles/roles.controller.js";
import {
  CreateExternalLinkDto,
  UpdateBrandingSettingsDto,
  UpdateExternalLinkDto,
  UpdateSiteSettingsDto
} from "../../settings/dto/settings.dto.js";
import { SettingsController } from "../../settings/settings.controller.js";
import {
  CreateStaffDto,
  StaffStatusMutationDto,
  UpdateStaffDto
} from "../../staff/dto/staff.dto.js";
import { StaffController } from "../../staff/staff.controller.js";
import {
  StaffPasswordController,
  StaffPasswordDto
} from "../../staff/staff-password.controller.js";

type DtoClass = new () => object;
type ControllerClass = abstract new (...args: never[]) => object;
const routeArgumentsMetadata = "__routeArguments__";

const writeBodies: Array<[ControllerClass, string, DtoClass]> = [
  [BlocksController, "update", UpdateBlockDefaultsDto],
  [PagesController, "create", CreatePageDto],
  [PagesController, "bulkStatus", BulkPageStatusDto],
  [PagesController, "update", UpdatePageDto],
  [PagesController, "applyTemplate", ApplyPageTemplateDto],
  [PagesController, "addSection", AddPageSectionDto],
  [PagesController, "reorderSections", ReorderPageSectionsDto],
  [PagesController, "updateSection", UpdatePageSectionDto],
  [PagesController, "duplicateSection", PageSectionVersionDto],
  [PagesController, "setSectionVisibility", SetPageSectionVisibilityDto],
  [PopupsController, "checkTargetConflicts", CheckPopupTargetConflictsDto],
  [PopupsController, "updateTypeDefaults", WritePopupTypeDefaultsDto],
  [PopupsController, "create", CreatePopupDto],
  [PopupsController, "update", UpdatePopupDto],
  [PopupsController, "duplicate", DuplicatePopupDto],
  [PopupsController, "activate", PopupVersionDto],
  [PopupsController, "deactivate", PopupVersionDto],
  [PopupsController, "archive", PopupVersionDto],
  [PopupsController, "resetDismissal", PopupVersionDto],
  [TemplatesController, "create", CreateTemplateDto],
  [TemplatesController, "update", UpdateTemplateDto],
  [TemplatesController, "duplicate", DuplicateTemplateDto],
  [TemplatesController, "setStatus", SetTemplateStatusDto],
  [TemplatesController, "addSection", AddTemplateSectionDto],
  [TemplatesController, "reorderSections", ReorderSectionsDto],
  [TemplatesController, "updateSection", UpdateOwnedSectionDto],
  [TemplatesController, "duplicateSection", SectionVersionPreconditionsDto],
  [TemplatesController, "setSectionVisibility", SetSectionVisibilityDto],
  [NavigationController, "create", CreateNavigationItemDto],
  [NavigationController, "update", UpdateNavigationItemDto],
  [NavigationController, "reorder", ReorderNavigationDto],
  [RolesController, "create", CreateRoleDto],
  [RolesController, "update", UpdateRoleDto],
  [RolesController, "remove", DeleteRoleDto],
  [SettingsController, "updateSite", UpdateSiteSettingsDto],
  [SettingsController, "updateBranding", UpdateBrandingSettingsDto],
  [SettingsController, "createExternalLink", CreateExternalLinkDto],
  [SettingsController, "updateExternalLink", UpdateExternalLinkDto],
  [StaffController, "create", CreateStaffDto],
  [StaffPasswordController, "change", StaffPasswordDto],
  [StaffController, "update", UpdateStaffDto],
  [StaffController, "enable", StaffStatusMutationDto],
  [StaffController, "disable", StaffStatusMutationDto],
  [StaffController, "archive", StaffStatusMutationDto],
  [StaffController, "remove", StaffStatusMutationDto],
  [StaffController, "restore", StaffStatusMutationDto]
];

describe("write-controller runtime validation", () => {
  it.each(writeBodies)(
    "pins an explicit DTO pipe for %s.%s",
    (controller, method, expectedType) => {
      const metadata = Reflect.getMetadata(routeArgumentsMetadata, controller, method) as Record<
        string,
        { pipes?: Array<{ expectedType?: DtoClass }> }
      >;
      const body = Object.entries(metadata).find(([key]) => key.startsWith("3:"))?.[1];

      expect(body?.pipes).toEqual(
        expect.arrayContaining([expect.objectContaining({ expectedType })])
      );
    }
  );
});
