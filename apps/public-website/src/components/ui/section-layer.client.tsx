"use client";

import { lazy, Suspense, type ComponentType } from "react";
import type { SectionDecorationKind } from "@taskedin/shared-types-validation/section-background";
import { useLoopVisibility } from "../interaction/use-loop-visibility.client";
import { useMotionEnvironment } from "../interaction/use-motion-environment.client";
import { HeroDecorationsIsland } from "../interaction/home-interaction-islands.client";

// The static pattern remains visible even when an optional chunk is unavailable.
function optionalEffect<Props extends object>(load: () => Promise<ComponentType<Props>>) {
  return lazy<ComponentType<Props>>(() =>
    load().then(
      (component) => ({ default: component }),
      () => ({ default: () => null })
    )
  );
}

const SineGrid = optionalEffect(() =>
  import("../interaction/hero-sine-grid.client").then((module) => module.HeroSineGrid)
);
const Gravity = optionalEffect(() =>
  import("../interaction/stellar-background.client").then((module) => module.StellarBackground)
);
const Antigravity = optionalEffect(() =>
  import("../interaction/antigravity-background.client").then(
    (module) => module.AntigravityBackground
  )
);
const FallingRays = optionalEffect(() =>
  import("../interaction/store-falling-rays-loader.client").then(
    (module) => module.StoreFallingRaysLoader
  )
);
const MagneticGlow = optionalEffect(() =>
  import("./magnetic-background-decoration.client").then(
    (module) => module.MagneticBackgroundDecoration
  )
);

type Props = Readonly<{
  kind: SectionDecorationKind;
  scale: number;
  color: string;
  animated: boolean;
}>;

// The layer wrapper already applies the authored opacity. Reuse the same
// artwork and pointer interactions without starting an offscreen motion loop.
export function FloatingShapeLayer({ color, animated }: Pick<Props, "color" | "animated">) {
  const { inViewport, ref } = useLoopVisibility<HTMLDivElement>();
  return (
    <div className="section-art__pattern" ref={ref}>
      <HeroDecorationsIsland
        grid={null}
        intensity={44}
        sectionMotion="float"
        shapes={{ animated: animated && inViewport, color, opacity: 100 }}
      />
    </div>
  );
}

function LayerEffect({ kind, scale, color, animated }: Props) {
  switch (kind) {
    case "sineGrid":
      return <SineGrid state={animated ? "running" : "paused"} scale={scale / 100} color={color} />;
    case "gravity":
    case "stars":
      return <Gravity variant={kind} />;
    case "antigravity":
      return <Antigravity />;
    case "fallingRays":
      return <FallingRays intensity={52} sectionMotion="interactive" />;
    case "magneticGlow":
      return <MagneticGlow preset="soft" shapeCount={1} />;
    default:
      return null;
  }
}

// A static pattern is always rendered by the server. A visible wave grid
// can replace that fallback with one still frame without starting a loop.
export function AnimatedSectionLayer({ kind, scale, color, animated }: Props) {
  const { inViewport, ref } = useLoopVisibility<HTMLDivElement>();
  const { ready, policy } = useMotionEnvironment({
    allowCompactAutoplay: true,
    autoplay: true,
    inViewport,
    intensity: 44,
    sectionMotion: "interactive"
  });
  const active = animated && ready && policy.autoplayState === "playing";
  const still = kind === "sineGrid" && ready && inViewport;
  return (
    <div
      className="section-art__runtime"
      data-layer-playing={animated ? active : undefined}
      ref={ref}
    >
      {(active || still) && (
        <Suspense fallback={null}>
          <LayerEffect kind={kind} scale={scale} color={color} animated={active} />
        </Suspense>
      )}
    </div>
  );
}
