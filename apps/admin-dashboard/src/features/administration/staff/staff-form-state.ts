import {
  createStaffInputSchema,
  updateStaffInputSchema,
  type AdminStaff,
  type CreateStaffInput,
  type UpdateStaffInput
} from "@taskedin/shared-types-validation";

export interface StaffFormValues {
  displayName: string;
  email: string;
  roleId: string;
  temporaryPassword: string;
}

export function createStaffFormValues(staff?: AdminStaff | null): StaffFormValues {
  return {
    displayName: staff?.displayName ?? "",
    email: staff?.email ?? "",
    roleId: staff?.role.id ?? "",
    temporaryPassword: ""
  };
}

export function buildStaffMutation(
  values: StaffFormValues,
  staff: AdminStaff | null
): CreateStaffInput | UpdateStaffInput {
  if (staff) {
    return updateStaffInputSchema.parse({
      displayName: values.displayName,
      email: values.email,
      roleId: values.roleId,
      expectedVersion: staff.version
    });
  }

  return createStaffInputSchema.parse({
    displayName: values.displayName,
    email: values.email,
    roleId: values.roleId,
    ...(values.temporaryPassword ? { temporaryPassword: values.temporaryPassword } : {})
  });
}
