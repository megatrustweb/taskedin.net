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
import { lazy, Suspense, type ComponentProps } from "react";
import type { PublicFeatureIconKey } from "@taskedin/shared-types-validation";

// Keep the whole gallery out of the navigation bundle on sites using the original icons.
const GalleryIcon = lazy(async () => ({ default: (await import("./block-icon")).BlockIcon }));
const featureIcons: Partial<Record<PublicFeatureIconKey, LucideIcon>> = {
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
  if (Icon) return <Icon {...props} />;
  return (
    <Suspense fallback={<Layers {...props} />}>
      <GalleryIcon iconKey={iconKey} {...props} />
    </Suspense>
  );
}
