"use client";

import { PanelLeftClose, PanelLeftOpen, PanelRightClose, PanelRightOpen } from "lucide-react";
import {
  useEffect,
  useRef,
  type CSSProperties,
  type Dispatch,
  type ReactNode,
  type SetStateAction
} from "react";

import { useOptionalAdminI18n } from "../../../i18n/admin-i18n-provider";
import { EditorIconButton } from "./section-list";
import { useResizableSidebar } from "./use-resizable-sidebar";

const collapsedSidebarWidth = 52;

// On phones the inspector follows the entire preview. Late image sizes can
// move it by hundreds of pixels after the user has jumped to it.
function revealSidebar(workspace: HTMLElement, signal: AbortSignal) {
  const sidebar = workspace.querySelector<HTMLElement>(".visual-editor-sidebar");
  const canvas = workspace.querySelector<HTMLElement>(".visual-canvas-column");
  if (!sidebar || signal.aborted) return;
  sidebar.focus({ preventScroll: true });
  sidebar.scrollIntoView({
    block: "start",
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth"
  });
  if (!canvas || !window.matchMedia("(max-width: 839px)").matches) return;
  let height = canvas.offsetHeight;
  const observer = new ResizeObserver(() => {
    if (signal.aborted || height === canvas.offsetHeight) return;
    height = canvas.offsetHeight;
    sidebar.scrollIntoView({ block: "start", behavior: "instant" });
  });
  observer.observe(canvas, { box: "border-box" });
  signal.addEventListener("abort", () => observer.disconnect(), { once: true });
}

export function CompositionWorkspace({
  children,
  preview,
  sidebarOpen,
  setSidebarOpen
}: Readonly<{
  children: ReactNode;
  preview: (openSidebar: () => void) => ReactNode;
  sidebarOpen: boolean;
  setSidebarOpen: Dispatch<SetStateAction<boolean>>;
}>) {
  const { direction, t } = useOptionalAdminI18n();
  const {
    minimumWidth: minimumSidebarWidth,
    resize,
    resizeWithKeyboard,
    sidebarBounds,
    sidebarWidth,
    startResize,
    stopResize,
    workspaceRef
  } = useResizableSidebar(sidebarOpen, direction);

  const jump = useRef<AbortController | null>(null);
  useEffect(() => () => jump.current?.abort(), []);

  function openSidebar() {
    setSidebarOpen(true);
    jump.current?.abort();
    const controller = new AbortController();
    jump.current = controller;
    for (const type of ["pointerdown", "touchstart", "wheel", "keydown", "resize"]) {
      window.addEventListener(type, () => controller.abort(), {
        capture: true,
        passive: true,
        signal: controller.signal
      });
    }
    window.requestAnimationFrame(() => {
      if (workspaceRef.current) revealSidebar(workspaceRef.current, controller.signal);
    });
  }
  return (
    <div
      className="page-visual-editor__workspace"
      data-sidebar-open={sidebarOpen}
      ref={workspaceRef}
      style={
        {
          "--visual-sidebar-width": `${sidebarOpen ? sidebarWidth : collapsedSidebarWidth}px`
        } as CSSProperties
      }
    >
      {preview(openSidebar)}
      <aside
        aria-label={t("pageBuilder.composition.settings")}
        tabIndex={-1}
        className={`visual-editor-sidebar${sidebarOpen ? "" : " is-collapsed"}`}
      >
        <EditorIconButton
          className="visual-sidebar-toggle"
          icon={
            direction === "rtl" ? (
              sidebarOpen ? (
                <PanelLeftClose aria-hidden size={18} />
              ) : (
                <PanelLeftOpen aria-hidden size={18} />
              )
            ) : sidebarOpen ? (
              <PanelRightClose aria-hidden size={18} />
            ) : (
              <PanelRightOpen aria-hidden size={18} />
            )
          }
          label={
            sidebarOpen
              ? t("pageBuilder.actions.closeSections")
              : t("pageBuilder.actions.openSections")
          }
          onClick={() => setSidebarOpen((current) => !current)}
        />
        <div aria-hidden={!sidebarOpen} className="visual-editor-sidebar__content">
          {children}
        </div>
        {sidebarOpen ? (
          <div
            aria-label={t("pageBuilder.actions.resizeSidebar")}
            aria-orientation="vertical"
            aria-valuemax={Math.round(sidebarBounds().maximum)}
            aria-valuemin={minimumSidebarWidth}
            aria-valuenow={sidebarWidth}
            className="visual-editor-sidebar__resize-handle"
            onKeyDown={resizeWithKeyboard}
            onPointerCancel={stopResize}
            onPointerDown={startResize}
            onPointerMove={resize}
            onPointerUp={stopResize}
            role="separator"
            tabIndex={0}
            title={t("pageBuilder.composition.dragToResize")}
          />
        ) : null}
      </aside>
    </div>
  );
}
