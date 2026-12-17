import {
  Activity,
  CalendarCheck,
  ChartNoAxesColumnIncreasing,
  ClipboardList,
  Globe,
  Layers,
  LockKeyhole,
  MessageSquare,
  Server,
  Settings,
  Shield,
  SlidersHorizontal,
  SquareCheckBig,
  Target,
  Users,
  type LucideIcon
} from "lucide-react";
import type { ComponentProps } from "react";
import type { PublicFeatureIconKey } from "@taskedin/shared-types-validation";

const featureIcons: Record<PublicFeatureIconKey, LucideIcon> = {
  activity: Activity,
  "bar-chart-2": ChartNoAxesColumnIncreasing,
  "calendar-check": CalendarCheck,
  "check-square": SquareCheckBig,
  "clipboard-list": ClipboardList,
  globe: Globe,
  layers: Layers,
  lock: LockKeyhole,
  "message-square": MessageSquare,
  server: Server,
  settings: Settings,
  shield: Shield,
  sliders: SlidersHorizontal,
  target: Target,
  users: Users
};

export function FeatureIcon({
  iconKey,
  ...props
}: Readonly<{ iconKey: PublicFeatureIconKey }> & ComponentProps<LucideIcon>) {
  const Icon = featureIcons[iconKey];
  return <Icon {...props} />;
}
