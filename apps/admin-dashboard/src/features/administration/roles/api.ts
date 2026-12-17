import {
  adminPermissionCatalogueSchema,
  adminRoleDeletePreviewSchema,
  adminRoleDeleteResultSchema,
  adminRoleSchema,
  createRoleInputSchema,
  deleteRoleInputSchema,
  paginatedResponseSchema,
  updateRoleInputSchema,
  type AdminPermissionCatalogue,
  type AdminRole,
  type AdminRoleDeletePreview,
  type AdminRoleDeleteResult,
  type CreateRoleInput,
  type PaginatedResponse,
  type PermissionModuleKey,
  type UpdateRoleInput
} from "@taskedin/shared-types-validation";

import type { AdministrationTransport } from "../api";

export interface RoleListInput {
  search?: string;
  kind?: "SYSTEM" | "CUSTOM";
  assignment?: "ASSIGNED" | "UNASSIGNED";
  module?: PermissionModuleKey;
  page: number;
  pageSize: 10 | 20 | 50 | 100;
}

export interface RolesApi {
  listRoles(input: RoleListInput): Promise<PaginatedResponse<AdminRole>>;
  listAllRoles(): Promise<AdminRole[]>;
  getRole(id: string): Promise<AdminRole>;
  permissionCatalogue(): Promise<AdminPermissionCatalogue>;
  createRole(input: CreateRoleInput): Promise<AdminRole>;
  updateRole(id: string, input: UpdateRoleInput): Promise<AdminRole>;
  roleDeletePreview(id: string): Promise<AdminRoleDeletePreview>;
  deleteRole(
    id: string,
    input: { expectedVersion: number; replacementRoleId?: string }
  ): Promise<AdminRoleDeleteResult>;
}

const roleListResponseSchema = paginatedResponseSchema(adminRoleSchema);

function rolePath(id: string, suffix = "") {
  return `/roles/${encodeURIComponent(id)}${suffix}`;
}

function listRolesPath(input: RoleListInput) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return `/roles?${params.toString()}`;
}

export function createRolesApi(transport: AdministrationTransport): RolesApi {
  const listRoles = async (input: RoleListInput) =>
    roleListResponseSchema.parse(await transport.get<unknown>(listRolesPath(input)));

  return {
    listRoles,
    async listAllRoles() {
      const firstPage = await listRoles({ page: 1, pageSize: 100 });
      const roles = [...firstPage.items];
      for (let page = 2; page <= firstPage.totalPages; page += 1) {
        const response = await listRoles({ page, pageSize: 100 });
        roles.push(...response.items);
      }
      return roles;
    },
    async getRole(id) {
      return adminRoleSchema.parse(await transport.get<unknown>(rolePath(id)));
    },
    async permissionCatalogue() {
      return adminPermissionCatalogueSchema.parse(
        await transport.get<unknown>("/permissions/catalog")
      );
    },
    async createRole(input) {
      const payload = createRoleInputSchema.parse(input);
      return adminRoleSchema.parse(await transport.post<unknown>("/roles", payload));
    },
    async updateRole(id, input) {
      const payload = updateRoleInputSchema.parse(input);
      return adminRoleSchema.parse(await transport.patch<unknown>(rolePath(id), payload));
    },
    async roleDeletePreview(id) {
      return adminRoleDeletePreviewSchema.parse(
        await transport.post<unknown>(rolePath(id, "/delete-preview"))
      );
    },
    async deleteRole(id, input) {
      const payload = deleteRoleInputSchema.parse(input);
      return adminRoleDeleteResultSchema.parse(
        await transport.delete<unknown>(rolePath(id), payload)
      );
    }
  };
}
