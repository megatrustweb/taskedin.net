import type { CSSProperties } from "react";

const timelineShapes = [
  { delay: -3.2, duration: 18, kind: "ring", rotation: -18, size: 76, x: 8, y: 12 },
  { delay: -9.4, duration: 24, kind: "dot", rotation: 12, size: 18, x: 31, y: 7 },
  { delay: -5.8, duration: 21, kind: "diamond", rotation: 34, size: 54, x: 67, y: 16 },
  { delay: -12.1, duration: 27, kind: "pill", rotation: -28, size: 88, x: 89, y: 29 },
  { delay: -1.7, duration: 20, kind: "dot", rotation: 8, size: 24, x: 14, y: 48 },
  { delay: -7.6, duration: 25, kind: "ring", rotation: 22, size: 62, x: 77, y: 54 },
  { delay: -15.2, duration: 29, kind: "diamond", rotation: -12, size: 42, x: 5, y: 76 },
  { delay: -4.5, duration: 22, kind: "pill", rotation: 31, size: 72, x: 49, y: 84 },
  { delay: -10.8, duration: 26, kind: "dot", rotation: 0, size: 20, x: 94, y: 91 }
] as const;

export function AboutTimelineDecoration() {
  return (
    <div aria-hidden="true" className="about-origin-timeline__shapes">
      {timelineShapes.map((shape, index) => (
        <span
          className="about-origin-timeline__shape"
          data-about-timeline-shape={shape.kind}
          key={`${shape.kind}-${index}`}
          style={
            {
              "--about-shape-delay": `${shape.delay}s`,
              "--about-shape-duration": `${shape.duration}s`,
              "--about-shape-rotation": `${shape.rotation}deg`,
              "--about-shape-size": `${shape.size}px`,
              "--about-shape-x": `${shape.x}%`,
              "--about-shape-y": `${shape.y}%`
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
