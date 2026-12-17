import type { CSSProperties } from "react";

const safeAspectRatioPattern = /^([1-9]\d{0,4}) \/ ([1-9]\d{0,4})$/;

function safeAspectRatio(value: string) {
  return safeAspectRatioPattern.test(value) ? value : "4 / 3";
}

export function EmptyMedia({
  aspectRatio,
  decorative = false,
  label
}: Readonly<{ aspectRatio: string; decorative?: boolean; label: string }>) {
  const accessibleLabel = label.trim() || "Media unavailable";
  const style = { aspectRatio: safeAspectRatio(aspectRatio) } satisfies CSSProperties;

  return (
    <div
      {...(decorative
        ? { "aria-hidden": true }
        : { "aria-label": accessibleLabel, role: "img" as const })}
      className="empty-media"
      data-media-state="missing"
      style={style}
    >
      <span aria-hidden="true" className="empty-media__mark" />
    </div>
  );
}
