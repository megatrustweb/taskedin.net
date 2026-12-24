"use client";

import dynamic from "next/dynamic";
import { createElement, Suspense, use, useEffect, useState, type ComponentType } from "react";
import { canWaitForApproach, createApproachGate, type ApproachScope } from "./island-approach";

type Gate = ReturnType<typeof createApproachGate>;

// If React needs to replace a pending server subtree during a client update,
// the original observation target no longer exists. Resume immediately.
function ResumeIsland({ gate }: { gate: Gate }) {
  useEffect(gate.activate, [gate]);
  return null;
}

export function createRouteClientIsland<Props extends object>(
  loader: () => Promise<ComponentType<Props>>,
  options?: {
    initialMarker: string;
    hydration?: "independent" | "on-approach";
    approachMargin?: () => string;
    approachScope?: ApproachScope;
    serverFallback?: ComponentType<Props & { Resolved: ComponentType<Props> }>;
  }
) {
  let LoadedComponent: ComponentType<Props> | undefined;
  let loadPromise: Promise<ComponentType<Props>> | undefined;
  const importComponent = () =>
    loader().then((Component) => {
      LoadedComponent = Component;
      return Component;
    });
  // The first rendered island can suspend hydration before its siblings request
  // their chunks. Only warm islands already present in the server-rendered DOM.
  // Client navigations and streamed sections keep the normal on-demand path.
  const marker = options?.initialMarker;
  const hasMarkup = () =>
    !!(marker && typeof document !== "undefined" && document.querySelector(marker));
  const present = hasMarkup();
  const onApproach = options?.hydration === "on-approach";
  const retry = present || (onApproach && typeof document !== "undefined");
  const load = () =>
    (loadPromise ??= retry ? importComponent().catch(importComponent) : importComponent());
  const preload = async () => {
    const request = load();
    try {
      await request;
    } catch (error) {
      if (loadPromise === request) loadPromise = undefined;
      throw error;
    }
  };
  const DynamicComponent = dynamic<Props>(load);
  let hydrating = typeof document !== "undefined";
  if (present && !(onApproach && canWaitForApproach(options?.approachScope))) {
    // A render may have joined the warm import already. Keep its one retry inside
    // that same promise and handle an unused rejection if navigation wins the race.
    void preload().catch(() => undefined);
  }

  const RouteClientIsland = (props: Props) =>
    createElement(LoadedComponent ?? DynamicComponent, props);

  function Content({ gate, props }: { gate: Gate | null; props: Props }) {
    if (gate) use(gate.ready);
    const Component = use(load());
    return createElement(Component, props);
  }

  function IndependentIsland(props: Props) {
    const [initial] = useState(() => {
      // Fast scripts can run before the streamed section reaches the document.
      // Check again when React actually reaches this section during hydration.
      if (!hydrating || !marker || (!present && !hasMarkup())) return null;
      const defer = onApproach && !LoadedComponent && canWaitForApproach(options?.approachScope);
      return {
        gate: defer
          ? createApproachGate(marker, preload, options?.approachMargin, options?.approachScope)
          : null
      };
    });
    const gate = initial?.gate ?? null;
    useEffect(() => {
      // Only the first mount owns the initial server markup. A later SPA
      // visit must render its content before committing the new route.
      hydrating = false;
      return gate?.observe();
    }, [gate]);
    // A suspended browser render must read the same promise on replay, even
    // after the module resolves. Only preloaded static SSR can skip the read.
    const server = typeof document === "undefined";
    const ready = initial ? null : (server && LoadedComponent) || use(load());
    const Fallback = server && options?.serverFallback;
    const fallback = Fallback && ready ? <Fallback {...props} Resolved={ready} /> : null;
    return (
      <Suspense fallback={gate ? <ResumeIsland gate={gate} /> : fallback}>
        {ready ? createElement(ready, props) : <Content gate={gate} props={props} />}
      </Suspense>
    );
  }

  return {
    Component: options?.hydration ? IndependentIsland : RouteClientIsland,
    preload
  } as const;
}
