import type { ReactNode } from "react";

export type FeatureWheelItem = {
  id: string;
  kind?: "feature" | "terminal";
  label: string;
  panel: ReactNode;
};
