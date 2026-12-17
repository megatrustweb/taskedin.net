import { z } from "zod";

export const resetPasswordSchema = z
  .object({
    token: z.string().min(1),
    password: z.string().min(12).max(256),
    confirmPassword: z.string().min(12)
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"]
  });
