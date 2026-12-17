import {
  changePasswordInputSchema,
  normalizeAuthenticatedStaff,
  normalizeLoginResponse,
  updateProfileInputSchema,
  type AuthenticatedStaff,
  type ChangePasswordInput,
  type LoginResponse,
  type UpdateProfileInput
} from "@taskedin/shared-types-validation";

export interface ProfileTransport {
  patch<Result>(path: string, body: unknown): Promise<Result>;
  post<Result>(path: string, body?: unknown): Promise<Result>;
}

export interface ProfileApi {
  updateProfile(input: UpdateProfileInput): Promise<AuthenticatedStaff>;
  changePassword(input: ChangePasswordInput): Promise<LoginResponse>;
}

export function createProfileApi(transport: ProfileTransport): ProfileApi {
  return {
    async updateProfile(input) {
      const payload = updateProfileInputSchema.parse(input);
      return normalizeAuthenticatedStaff(await transport.patch<unknown>("/auth/profile", payload));
    },
    async changePassword(input) {
      const payload = changePasswordInputSchema.parse(input);
      return normalizeLoginResponse(
        await transport.post<unknown>("/auth/change-password", payload)
      );
    }
  };
}
