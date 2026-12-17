"use client";

import { Check, Link2 } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

const subscribe = () => () => {};
const canCopy = () => Boolean(navigator.clipboard?.writeText);

export function CopyArticleLink({
  label,
  success,
  error,
  preview
}: Readonly<{
  label: string;
  success: string;
  error: string;
  preview?: boolean;
}>) {
  const available = useSyncExternalStore(subscribe, canCopy, () => false);
  const [status, setStatus] = useState<"idle" | "pending" | "done" | "error">("idle");
  useEffect(() => {
    if (status !== "done" && status !== "error") return;
    const timer = window.setTimeout(() => setStatus("idle"), status === "done" ? 2200 : 4800);
    return () => window.clearTimeout(timer);
  }, [status]);
  async function copy() {
    setStatus("pending");
    try {
      await navigator.clipboard.writeText(window.location.origin + window.location.pathname);
      setStatus("done");
    } catch {
      setStatus("error");
    }
  }
  if (!available && !preview) return null;
  return (
    <button
      type="button"
      className="article-copy"
      onClick={copy}
      disabled={preview || status === "pending"}
    >
      {status === "done" ? <Check size={21} aria-hidden /> : <Link2 size={21} aria-hidden />}
      <span aria-live="polite">
        {status === "done" ? success : status === "error" ? error : label}
      </span>
    </button>
  );
}
