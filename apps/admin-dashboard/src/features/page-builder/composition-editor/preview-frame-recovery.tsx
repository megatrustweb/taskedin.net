import { useEffect, useReducer, useState } from "react";
import { Button } from "../../../components/ui";

interface PreviewFrameState {
  error: string | null;
  instance: number;
  ready: boolean;
}

type PreviewFrameAction = { type: "error" | "loading" | "ready" | "retry" | "timeout" };

const initialPreviewFrameState: PreviewFrameState = {
  error: null,
  instance: 0,
  ready: false
};

export function reducePreviewFrame(
  state: PreviewFrameState,
  action: PreviewFrameAction
): PreviewFrameState {
  switch (action.type) {
    case "timeout":
      if (state.ready || state.error) return state;
      return { ...state, error: "The public preview is unavailable." };
    case "error":
      return { ...state, error: "The public preview is unavailable.", ready: false };
    case "loading":
      return state.ready ? { ...state, ready: false } : state;
    case "ready":
      return state.error || state.ready ? state : { ...state, ready: true };
    case "retry":
      return { error: null, instance: state.instance + 1, ready: false };
  }
}

// A failed iframe can still emit "load". Only an origin-checked ready message
// completes the handshake. Retry remounts just the frame, outside the draft state.
export function usePreviewFrameRecovery(url: string, enabled = true) {
  const source = enabled ? url : null;
  const [previousSource, setPreviousSource] = useState(source);
  const [frame, dispatch] = useReducer(reducePreviewFrame, initialPreviewFrameState);
  // Never reuse the old document's ready signal or failure on navigation.
  if (source !== previousSource) {
    setPreviousSource(source);
    dispatch({ type: "retry" });
  }
  useEffect(() => {
    if (!enabled || frame.ready || frame.error) return;
    const timeout = window.setTimeout(() => dispatch({ type: "timeout" }), 15000);
    return () => window.clearTimeout(timeout);
  }, [enabled, frame.error, frame.instance, frame.ready, url]);
  return [frame, dispatch] as const;
}

export function PreviewFrameFailure({
  message = "The public preview is unavailable.",
  onRetry,
  retryLabel = "Retry public preview"
}: Readonly<{ message?: string; onRetry: () => void; retryLabel?: string }>) {
  return (
    <div className="visual-preview-loading" role="alert">
      <div className="visual-preview-failure">
        <p>{message}</p>
        <Button onClick={onRetry} type="button" variant="secondary">
          {retryLabel}
        </Button>
      </div>
    </div>
  );
}
