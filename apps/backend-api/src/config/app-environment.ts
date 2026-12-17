import { z } from "zod";

export const appEnvironmentSchema = z.preprocess(
  (value) => (value === "local" ? "development" : value),
  z.enum(["development", "test", "staging", "production"])
);
