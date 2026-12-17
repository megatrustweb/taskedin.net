import { BadgeCheck } from "lucide-react";

/** Decorative mark for benefits and inclusions. The surrounding text supplies the meaning. */
export function ChecklistMark({
  className,
  size = 22
}: Readonly<{ className?: string; size?: number }>) {
  return (
    <BadgeCheck
      aria-hidden="true"
      className={className ? `checklist-mark ${className}` : "checklist-mark"}
      size={size}
    />
  );
}
