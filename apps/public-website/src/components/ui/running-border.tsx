import type { CSSProperties } from "react";

// A normalized perimeter keeps the same position on every card, regardless of size.
export function RunningBorder({ phase = 0 }: Readonly<{ phase?: number }>) {
  return (
    <svg
      aria-hidden="true"
      className="running-border"
      focusable="false"
      style={{ "--running-offset": phase } as CSSProperties}
    >
      {/* All strokes share a leading edge. Shorter strokes intensify the tip. */}
      {[17, 13, 10, 7, 5, 3, 1.4, 0.3].map((length) => (
        <rect
          key={length}
          width="100%"
          height="100%"
          pathLength={100}
          strokeDasharray={`${length} ${100 - length}`}
          style={{ "--trail-start": length } as CSSProperties}
        />
      ))}
    </svg>
  );
}
