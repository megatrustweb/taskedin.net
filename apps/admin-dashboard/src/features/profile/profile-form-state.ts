import {
  changePasswordInputSchema,
  updateProfileInputSchema,
  type ChangePasswordInput,
  type UpdateProfileInput
} from "@taskedin/shared-types-validation";
import { z } from "zod";

export interface PasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

const passwordFormSchema = z
  .object({
    currentPassword: z.string().min(1).max(256),
    newPassword: z.string().min(12).max(256),
    confirmPassword: z.string().min(1).max(256)
  })
  .strict()
  .superRefine((value, context) => {
    if (value.newPassword !== value.confirmPassword) {
      context.addIssue({
        code: "custom",
        message: "PASSWORD_CONFIRMATION_MISMATCH",
        path: ["confirmPassword"]
      });
    }
    if (value.newPassword === value.currentPassword) {
      context.addIssue({
        code: "custom",
        message: "PASSWORD_REUSE_FORBIDDEN",
        path: ["newPassword"]
      });
    }
  });

export function buildProfileMutation(
  displayName: string,
  expectedVersion: number
): UpdateProfileInput {
  return updateProfileInputSchema.parse({ displayName, expectedVersion });
}

export function buildPasswordMutation(values: PasswordFormValues): ChangePasswordInput {
  const parsed = passwordFormSchema.parse(values);
  return changePasswordInputSchema.parse({
    currentPassword: parsed.currentPassword,
    newPassword: parsed.newPassword
  });
}
