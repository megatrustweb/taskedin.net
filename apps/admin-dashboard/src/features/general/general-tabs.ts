import { BarChart3, FileSearch, Globe, Link2, Palette, Route, ShieldCheck } from "lucide-react";

export const generalTabs = [
  { id: "branding", label: "shell.navigation.branding", permission: "branding", Icon: Palette },
  {
    id: "site",
    label: "shell.navigation.defaultLanguageRouting",
    permission: "settings",
    Icon: Globe
  },
  {
    id: "external-links",
    label: "shell.navigation.externalLinks",
    permission: "external_links",
    Icon: Link2
  },
  { id: "seo", label: "shell.navigation.seoSettings", permission: "settings", Icon: FileSearch },
  { id: "sitemap", label: "shell.navigation.sitemap", permission: "settings", Icon: Route },
  { id: "robots", label: "shell.navigation.robots", permission: "settings", Icon: ShieldCheck },
  { id: "analytics", label: "shell.navigation.analytics", permission: "settings", Icon: BarChart3 }
] as const;

export type GeneralTab = (typeof generalTabs)[number]["id"];
export function generalTab(value: string) {
  return generalTabs.find((tab) => tab.id === value)?.id;
}
