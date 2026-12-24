export const uploadTypes = ["images", "svg", "documents", "videos"] as const;
export type Kind = (typeof uploadTypes)[number];
type Limit = { enabled: boolean; mb: number; blocked?: string[] };
type Rules = Record<Kind, Limit> & {
  optimization: { format: string; quality: number; maxSide: number };
};
export type UploadData = {
  rules: Rules;
  version: number;
  ceilings: Record<Kind, number>;
  formats: Record<Kind, string[]>;
  scanner: boolean;
  provider: string;
  state: string;
  available: number | null;
  groups: { mime: string; files: number; bytes: number; provider: string }[];
};

export type UploadTab = "rules" | "optimization" | "distribution" | "inventory";

export function storageSize(
  bytes: number,
  number: (value: number, options?: Intl.NumberFormatOptions) => string
) {
  const units = ["B", "KiB", "MiB", "GiB", "TiB"];
  let rank = 0;
  while (bytes >= 1024 && rank < units.length - 1) {
    bytes /= 1024;
    rank++;
  }
  return `${number(bytes, { maximumFractionDigits: 2 })} ${units[rank]}`;
}
