"use client";

import type { CustomCodeFrame as CustomCodeFrameConfig } from "@taskedin/shared-types-validation";
import { useEffect, useRef, useState } from "react";

import {
  createCustomCodeMessageBudget,
  parseCustomCodeFrameMessage,
  type CustomCodeDiagnostic
} from "./custom-code-messages";
import styles from "./custom-code.module.css";

type FrameSource = { kind: "url"; src: string } | { kind: "document"; srcDoc: string };
const publicLoadGraceMs = 8000;

export interface CustomCodeFrameProps {
  diagnosticsEnabled?: boolean;
  frame: CustomCodeFrameConfig;
  instanceToken: string;
  mode: "public" | "preview";
  onDiagnostic?: (diagnostic: CustomCodeDiagnostic) => void;
  source: FrameSource;
  title: string;
  unavailableLabel?: string;
}

export function clampCustomCodeFrameHeight(value: number, frame: CustomCodeFrameConfig): number {
  return Math.min(frame.maxHeight, Math.max(frame.minHeight, Math.ceil(value)));
}

export function notifyCustomCodeFrameReady(
  target: { postMessage(message: unknown, targetOrigin: string): void } | null,
  instanceToken: string,
  diagnosticsEnabled: boolean
) {
  target?.postMessage({ type: "taskedin:custom-code-parent-ready", instanceToken }, "*");
  if (diagnosticsEnabled) {
    target?.postMessage({ type: "taskedin:custom-code-diagnostics-ready", instanceToken }, "*");
  }
}

export function createCustomCodeHandshakeController(onUnavailable: () => void, timeoutMs = 1500) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let loadCount = 0;
  let failed = false;
  let hidden = false;
  let deadlineMs: number | null = null;

  const clear = () => {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const fail = () => {
    clear();
    if (failed) return;
    failed = true;
    onUnavailable();
  };
  const arm = (delay = timeoutMs) => {
    clear();
    deadlineMs = delay;
    if (failed || hidden) return;
    timer = setTimeout(fail, delay);
  };

  return {
    startMonitoring(initialWaitMs = timeoutMs) {
      if (deadlineMs === null) arm(initialWaitMs);
    },
    setHidden(value: boolean) {
      hidden = value;
      if (hidden) clear();
      else if (deadlineMs !== null) arm(deadlineMs);
    },
    beginLoad() {
      if (failed) return;
      loadCount += 1;
      if (loadCount > 1) {
        fail();
        return;
      }
      arm();
    },
    dispose() {
      clear();
      deadlineMs = null;
    },
    markReady: arm,
    reset() {
      clear();
      deadlineMs = null;
      loadCount = 0;
      failed = false;
    }
  };
}

export function CustomCodeFrame({
  diagnosticsEnabled = false,
  frame,
  instanceToken,
  mode,
  onDiagnostic,
  source,
  title,
  unavailableLabel = "Custom content is unavailable"
}: Readonly<CustomCodeFrameProps>) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const budgetRef = useRef(createCustomCodeMessageBudget(0));
  const [height, setHeight] = useState<number>(frame.fallbackHeight);
  const [unavailable, setUnavailable] = useState(false);
  const handshakeRef = useRef<ReturnType<typeof createCustomCodeHandshakeController> | null>(null);
  if (!handshakeRef.current) {
    handshakeRef.current = createCustomCodeHandshakeController(() => setUnavailable(true));
  }

  useEffect(() => {
    const handshake = handshakeRef.current;
    const iframe = iframeRef.current;
    if (!handshake || !iframe) return;
    const visibilityChanged = () => handshake.setHidden(document.hidden);
    visibilityChanged();
    document.addEventListener("visibilitychange", visibilityChanged);

    // A public iframe may still be waiting for native lazy loading. Its first
    // load or heartbeat starts the normal deadline, even before it is visible.
    // Guard a missed load during hydration once the frame enters the viewport.
    let observer: IntersectionObserver | undefined;
    if (mode === "public" && "IntersectionObserver" in window) {
      observer = new IntersectionObserver((entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer?.disconnect();
        handshake.startMonitoring(publicLoadGraceMs);
      });
      observer.observe(iframe);
    } else {
      handshake.startMonitoring(mode === "public" ? publicLoadGraceMs : undefined);
    }
    return () => {
      observer?.disconnect();
      document.removeEventListener("visibilitychange", visibilityChanged);
      handshake.dispose();
    };
  }, [mode]);

  useEffect(() => {
    const receive = (event: MessageEvent<unknown>) => {
      const parsed = parseCustomCodeFrameMessage(event, {
        budget: budgetRef.current,
        diagnosticsEnabled: mode === "preview" && diagnosticsEnabled,
        instanceToken,
        now: performance.now(),
        source: iframeRef.current?.contentWindow ?? null
      });
      if (!parsed) return;
      budgetRef.current = parsed.budget;
      if (parsed.message.type === "ready" || parsed.message.type === "heartbeat") {
        handshakeRef.current?.markReady();
      }
      if (parsed.message.type === "height") {
        setHeight(clampCustomCodeFrameHeight(parsed.message.height, frame));
      }
      if (
        mode === "preview" &&
        (parsed.message.type === "console" ||
          (parsed.message.type === "runtime-error" && "message" in parsed.message))
      ) {
        onDiagnostic?.(parsed.message);
      }
    };
    window.addEventListener("message", receive);
    return () => window.removeEventListener("message", receive);
  }, [diagnosticsEnabled, frame, instanceToken, mode, onDiagnostic]);

  useEffect(() => {
    notifyCustomCodeFrameReady(
      iframeRef.current?.contentWindow ?? null,
      instanceToken,
      diagnosticsEnabled
    );
  }, [diagnosticsEnabled, instanceToken]);

  if (unavailable) {
    return (
      <div className={styles.unavailable} data-custom-code-unavailable="true" role="status">
        {unavailableLabel}
      </div>
    );
  }

  const sourceProps = source.kind === "url" ? { src: source.src } : { srcDoc: source.srcDoc };
  return (
    <iframe
      {...sourceProps}
      className={styles.frame}
      key={instanceToken}
      loading={mode === "public" ? "lazy" : undefined}
      onLoad={() => {
        handshakeRef.current?.beginLoad();
        notifyCustomCodeFrameReady(
          iframeRef.current?.contentWindow ?? null,
          instanceToken,
          diagnosticsEnabled
        );
      }}
      ref={iframeRef}
      referrerPolicy="no-referrer"
      sandbox="allow-scripts"
      scrolling="auto"
      style={{
        height: `${height}px`,
        maxHeight: `${frame.maxHeight}px`,
        minHeight: `${frame.minHeight}px`
      }}
      title={title}
    />
  );
}
