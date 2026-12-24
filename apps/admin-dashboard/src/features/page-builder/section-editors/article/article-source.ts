import { createContext } from "react";
import type { CmsPage } from "../../../../lib/types";

type ArticleSourceValue = Pick<CmsPage, "titleAr" | "titleEn" | "blogPost">;

// Loaded by the existing permission-checked Page preview, also used by the
// public preview frame. Only an explicit override belongs in Block content.
export const ArticleSource = createContext<ArticleSourceValue | null>(null);
