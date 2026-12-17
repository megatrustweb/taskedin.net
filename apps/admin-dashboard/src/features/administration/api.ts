import {
  adminRoleSummarySchema,
  adminStaffSchema,
  createStaffInputSchema,
  paginatedResponseSchema,
  updateStaffInputSchema,
  type AdminRoleSummary,
  type AdminStaff,
  type CreateStaffInput,
  type PaginatedResponse,
  type StaffStatus,
  type UpdateStaffInput
} from "@taskedin/shared-types-validation";
import { z } from "zod";

export interface AdministrationTransport {
  get<Result>(path: string): Promise<Result>;
  post<Result>(path: string, body?: unknown): Promise<Result>;
  patch<Result>(path: string, body: unknown): Promise<Result>;
  delete<Result>(path: string, body?: unknown): Promise<Result>;
}

export interface StaffListInput {
  search?: string;
  status?: StaffStatus;
  roleId?: string;
  roleKind?: "SYSTEM" | "CUSTOM";
  lastLogin?: "HAS_LOGIN" | "NEVER_LOGGED_IN";
  createdFrom?: string;
  createdTo?: string;
  sortBy?: "displayName" | "email" | "status" | "lastLoginAt" | "createdAt" | "updatedAt";
  sortDirection?: "asc" | "desc";
  page: number;
  pageSize: 10 | 20 | 50 | 100;
}

export type StaffLifecycleAction = "enable" | "disable" | "archive" | "restore";

export interface AdministrationApi {
  listStaff(input: StaffListInput): Promise<PaginatedResponse<AdminStaff>>;
  getStaff(id: string): Promise<AdminStaff>;
  staffRoleOptions(): Promise<AdminRoleSummary[]>;
  createStaff(input: CreateStaffInput): Promise<AdminStaff>;
  updateStaff(id: string, input: UpdateStaffInput): Promise<AdminStaff>;
  deleteStaff(id: string, expectedVersion: number): Promise<{ id: string }>;
  changeStaffStatus(
    id: string,
    action: StaffLifecycleAction,
    expectedVersion: number
  ): Promise<AdminStaff>;
}

const staffListResponseSchema = paginatedResponseSchema(adminStaffSchema);
const staffRoleOptionsSchema = z.array(adminRoleSummarySchema);

function staffPath(id: string, action?: StaffLifecycleAction) {
  const base = `/staff/${encodeURIComponent(id)}`;
  return action ? `${base}/${action}` : base;
}

function listStaffPath(input: StaffListInput) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(input)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  return `/staff?${params.toString()}`;
}

export function createAdministrationApi(transport: AdministrationTransport): AdministrationApi {
  return {
    async listStaff(input) {
      return staffListResponseSchema.parse(await transport.get<unknown>(listStaffPath(input)));
    },
    async getStaff(id) {
      return adminStaffSchema.parse(await transport.get<unknown>(staffPath(id)));
    },
    async staffRoleOptions() {
      return staffRoleOptionsSchema.parse(await transport.get<unknown>("/staff/role-options"));
    },
    async createStaff(input) {
      const payload = createStaffInputSchema.parse(input);
      return adminStaffSchema.parse(await transport.post<unknown>("/staff", payload));
    },
    async updateStaff(id, input) {
      const payload = updateStaffInputSchema.parse(input);
      return adminStaffSchema.parse(await transport.patch<unknown>(staffPath(id), payload));
    },
    async deleteStaff(id, expectedVersion) {
      return z
        .object({ id: z.string().uuid() })
        .parse(await transport.post<unknown>(staffPath(id) + "/purge", { expectedVersion }));
    },
    async changeStaffStatus(id, action, expectedVersion) {
      return adminStaffSchema.parse(
        await transport.patch<unknown>(staffPath(id, action), { expectedVersion })
      );
    }
  };
}
