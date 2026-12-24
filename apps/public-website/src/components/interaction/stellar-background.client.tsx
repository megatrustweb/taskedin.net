"use client";

import { type CSSProperties, useEffect, useRef, useState } from "react";

import { gravityEntryInset, useLoopVisibility } from "./use-loop-visibility.client";
import { useMotionEnvironment } from "./use-motion-environment.client";
import { deferCanvas } from "./defer-canvas";
import {
  GRAVITY_STAR_COUNT,
  seededRandom,
  stellarDensityTier,
  type StellarDensityTier
} from "./particle-settings";

export type StellarBackgroundVariant = "gravity" | "stars";

export type SpringAxis = {
  position: number;
  velocity: number;
};

type StarLayerConfig = {
  count: number;
  duration: number;
  seed: number;
  size: number;
};

export const STAR_FIELD_SIZE = 4000;
export const STAR_FIELD_TRAVEL = 2000;
export const STAR_PARALLAX_FACTOR = 0.05;
export const STAR_SPRING_DAMPING = 20;
export const STAR_SPRING_STIFFNESS = 50;

export const STAR_LAYERS = [
  { count: 1000, duration: 50, seed: 71_509, size: 1 },
  { count: 400, duration: 100, seed: 611_811, size: 2 },
  { count: 200, duration: 150, seed: 2_005, size: 3 }
] as const satisfies readonly StarLayerConfig[];

const STAR_DENSITY_SCALE = {
  base: 1,
  extraLarge: 1.65,
  large: 1.35
} as const satisfies Record<StellarDensityTier, number>;

export function starLayersForWidth(viewportWidth: number): StarLayerConfig[] {
  const density = stellarDensityTier(viewportWidth);
  const scale = STAR_DENSITY_SCALE[density];
  return STAR_LAYERS.map((layer) => ({
    ...layer,
    count: Math.round((layer.count * scale) / 10) * 10
  }));
}

export function createStarShadowField(count: number, seed: number) {
  const random = seededRandom(seed);
  return Array.from({ length: count }, () => {
    const x = Math.floor(random() * STAR_FIELD_SIZE) - STAR_FIELD_TRAVEL;
    const y = Math.floor(random() * STAR_FIELD_SIZE) - STAR_FIELD_TRAVEL;
    return `${x}px ${y}px currentColor`;
  }).join(", ");
}

export function stepSpringAxis(
  axis: SpringAxis,
  target: number,
  elapsedSeconds: number
): SpringAxis {
  const step = Math.min(1 / 30, Math.max(0, elapsedSeconds));
  const acceleration =
    (target - axis.position) * STAR_SPRING_STIFFNESS - axis.velocity * STAR_SPRING_DAMPING;
  const velocity = axis.velocity + acceleration * step;
  return {
    position: axis.position + velocity * step,
    velocity
  };
}

function GravityField({
  interactive,
  onPaint,
  running
}: Readonly<{ interactive: boolean; onPaint: (ready: boolean) => void; running: boolean }>) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hostRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = hostRef.current;
    const canvas = canvasRef.current;
    if (!host || !canvas || !running) return;
    return deferCanvas(
      () => import("./stellar-gravity"),
      ({ mountGravityCanvas }) => mountGravityCanvas(host, canvas, interactive, onPaint)
    );
  }, [interactive, onPaint, running]);

  return (
    <div
      className="taskedin-stellar-background__gravity-field"
      data-stellar-count={GRAVITY_STAR_COUNT}
      data-stellar-density="base"
      data-stellar-pointer="idle"
      ref={hostRef}
    >
      <canvas ref={canvasRef} />
    </div>
  );
}

function StarField({ interactive, running }: Readonly<{ interactive: boolean; running: boolean }>) {
  const hostRef = useRef<HTMLDivElement>(null);
  const layerRefs = useRef<Array<HTMLDivElement | null>>([]);
  const parallaxRef = useRef<HTMLDivElement>(null);
  const starRefs = useRef<Array<HTMLSpanElement | null>>([]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host || !running) return;
    let currentDensity: StellarDensityTier | null = null;

    const updateDensity = () => {
      const nextDensity = stellarDensityTier(window.innerWidth);
      if (nextDensity === currentDensity) return;
      currentDensity = nextDensity;
      const layers = starLayersForWidth(window.innerWidth);
      host.dataset.stellarDensity = nextDensity;
      host.dataset.stellarCount = String(layers.reduce((total, layer) => total + layer.count, 0));
      layers.forEach((layer, layerIndex) => {
        const field = createStarShadowField(layer.count, layer.seed);
        starRefs.current[layerIndex * 2]?.style.setProperty("box-shadow", field);
        starRefs.current[layerIndex * 2 + 1]?.style.setProperty("box-shadow", field);
        if (layerRefs.current[layerIndex]) {
          layerRefs.current[layerIndex].dataset.stellarCount = String(layer.count);
        }
      });
    };

    updateDensity();
    window.addEventListener("resize", updateDensity);
    return () => window.removeEventListener("resize", updateDensity);
  }, [running]);

  useEffect(() => {
    const host = hostRef.current;
    const parallax = parallaxRef.current;
    if (!host || !parallax || !running) return;

    // The CSS star layers keep travelling on touch. Without pointer input
    // the parallax spring stays exactly at its initial offset.
    if (!interactive) {
      parallax.style.transform = "translate3d(1px, 1px, 0)";
      return () => {
        parallax.style.removeProperty("transform");
      };
    }

    let frameId = 0;
    let lastTime = performance.now();
    let targetX = 1;
    let targetY = 1;
    let x: SpringAxis = { position: 1, velocity: 0 };
    let y: SpringAxis = { position: 1, velocity: 0 };

    const onPointerMove = (event: PointerEvent) => {
      const bounds = host.getBoundingClientRect();
      const inside =
        event.clientX >= bounds.left &&
        event.clientX <= bounds.right &&
        event.clientY >= bounds.top &&
        event.clientY <= bounds.bottom;
      if (!inside) return;
      targetX = -(event.clientX - window.innerWidth / 2) * STAR_PARALLAX_FACTOR;
      targetY = -(event.clientY - window.innerHeight / 2) * STAR_PARALLAX_FACTOR;
      host.dataset.stellarPointer = "active";
    };

    const renderFrame = (time: number) => {
      const elapsed = Math.min(34, Math.max(1, time - lastTime)) / 1000;
      lastTime = time;
      x = stepSpringAxis(x, targetX, elapsed);
      y = stepSpringAxis(y, targetY, elapsed);
      parallax.style.transform = `translate3d(${x.position.toFixed(3)}px, ${y.position.toFixed(3)}px, 0)`;
      frameId = window.requestAnimationFrame(renderFrame);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    frameId = window.requestAnimationFrame(renderFrame);
    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener("pointermove", onPointerMove);
      parallax.style.removeProperty("transform");
    };
  }, [interactive, running]);

  return (
    <div
      className="taskedin-stellar-background__star-field"
      data-stellar-count={STAR_LAYERS.reduce((total, layer) => total + layer.count, 0)}
      data-stellar-density="base"
      data-stellar-pointer="idle"
      ref={hostRef}
    >
      <div className="taskedin-stellar-background__parallax" ref={parallaxRef}>
        {STAR_LAYERS.map((layer, layerIndex) => (
          <div
            className="taskedin-stellar-background__layer"
            data-stellar-count={layer.count}
            data-stellar-layer={layerIndex + 1}
            key={layer.size}
            ref={(node) => {
              layerRefs.current[layerIndex] = node;
            }}
            style={
              {
                "--stellar-duration": `${layer.duration}s`,
                "--stellar-size": `${layer.size}px`
              } as CSSProperties
            }
          >
            {[0, STAR_FIELD_TRAVEL].map((offset, duplicateIndex) => (
              <span
                className="taskedin-stellar-background__stars"
                data-stellar-field={duplicateIndex + 1}
                key={offset}
                ref={(node) => {
                  starRefs.current[layerIndex * 2 + duplicateIndex] = node;
                }}
                style={{ insetBlockStart: `${offset}px` }}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function StellarBackground({
  intensity = 44,
  variant
}: Readonly<{ intensity?: number; variant: StellarBackgroundVariant }>) {
  const { inViewport, ref } = useLoopVisibility<HTMLDivElement>(
    undefined,
    variant === "gravity" ? gravityEntryInset : 0
  );
  const { policy, ready } = useMotionEnvironment({
    allowCompactAutoplay: true,
    autoplay: true,
    inViewport,
    intensity,
    sectionMotion: "interactive"
  });
  const running = ready && policy.autoplayState === "playing";
  const [painted, setPainted] = useState(false);
  const enhanced = running && (variant === "stars" || painted);

  return (
    <div
      aria-hidden="true"
      className="background-decoration taskedin-stellar-background"
      data-stellar-background={variant}
      data-stellar-state={enhanced ? "running" : "static"}
      ref={ref}
    >
      {variant === "gravity" ? (
        <GravityField
          interactive={policy.pointer === "fine"}
          onPaint={setPainted}
          running={running}
        />
      ) : (
        <StarField interactive={policy.pointer === "fine"} running={running} />
      )}
    </div>
  );
}
