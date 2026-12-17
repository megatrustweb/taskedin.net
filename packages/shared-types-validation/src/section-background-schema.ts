import { z } from "zod";
import { isSectionBackground, type SectionBackground } from "./section-background-values.ts";

// Use the same bounded predicate at the HTTP, draft-preview and render boundaries.
export const sectionBackgroundSchema = z.custom<SectionBackground>(isSectionBackground, {
  message: "Invalid section fill or decoration layers."
});
