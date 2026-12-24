"use client";

import { FileText, Minimize2 } from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode
} from "react";
import { createPortal } from "react-dom";
import { useAdminDialog } from "../../../../components/admin-dialog";
import { useAdminI18n } from "../../../../i18n/admin-i18n-provider";
import {
  captureHistoryTarget,
  restoreHistoryTarget,
  type HistoryTarget
} from "../../../editor-safety/history-target";
import { VisualHistoryContext } from "../../../editor-safety/visual-history";
import styles from "./article-workspace.module.css";

export const ArticleWorkspaceContext = createContext<{
  expanded: boolean;
  activeId: string;
  host: HTMLElement | null;
  activate: (id: string) => void;
  expand: (editor: HTMLElement) => void;
} | null>(null);

type Props = {
  guide?: boolean;
  children: ReactNode;
  scope: string;
  language: "ar" | "en";
  figures: number;
  confirming: boolean;
};

// Both layouts use the same draft. Only the currently focused text field
// projects its formatting and link controls into the fixed header.
export function ArticleWorkspace({
  guide,
  children,
  scope,
  language,
  figures,
  confirming
}: Readonly<Props>) {
  const { t, direction } = useAdminI18n();
  const history = useContext(VisualHistoryContext);
  const surface = history?.surface;
  const [open, setOpen] = useState(false);
  const [host, setHost] = useState<HTMLDivElement | null>(null);
  const [field, setField] = useState("");
  const intro = "widget-html-" + language;
  const index = Number(/^widget-figure-html-(\d+)-/.exec(field)?.[1]);
  const activeId = field.endsWith("-" + language) && index > 0 && index <= figures ? field : intro;
  const inline = useRef<HTMLDivElement>(null);
  const bookmark = useRef<HistoryTarget | null>(null);
  const transfer = useRef<HistoryTarget | null>(null);
  const { dialogRef, requestClose } = useAdminDialog({
    open,
    isBusy: confirming,
    onClose() {
      const modal = dialogRef.current;
      const editor = modal?.querySelector<HTMLElement>("#" + CSS.escape(activeId));
      const target = modal && editor ? captureHistoryTarget(modal, editor) : null;
      transfer.current = target?.selection
        ? target
        : bookmark.current?.id === activeId
          ? bookmark.current
          : { id: activeId };
      setOpen(false);
    }
  });

  useLayoutEffect(() => {
    const element = dialogRef.current;
    if (!open || !element) return;
    if (surface)
      surface.current = {
        element,
        close: () => {
          transfer.current = null;
          setOpen(false);
        }
      };
    // The media picker mounts its own portal above this dialog.
    const siblings = Array.from(document.body.children).filter(
      (node): node is HTMLElement =>
        node instanceof HTMLElement &&
        node !== element &&
        !node.inert &&
        node.matches("main,div,section,aside,header,nav,form")
    );
    for (const node of siblings) node.inert = true;
    return () => {
      if (surface?.current?.element === element) surface.current = null;
      for (const node of siblings) node.inert = false;
    };
  }, [open, surface, dialogRef]);

  useEffect(() => {
    if (!transfer.current) return;
    const frame = requestAnimationFrame(() => {
      const target = transfer.current;
      const root = open ? dialogRef.current : inline.current;
      if (!target || !root) return;
      transfer.current = null;
      void restoreHistoryTarget(root, { ...target, inspector: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, dialogRef]);

  function expand(editor: HTMLElement) {
    if (!inline.current) return;
    const target = captureHistoryTarget(inline.current, editor);
    transfer.current = target;
    bookmark.current = target;
    setField(editor.id);
    setOpen(true);
  }
  const content = (
    <ArticleWorkspaceContext.Provider
      value={{ expanded: open, activeId, host, activate: setField, expand }}
    >
      {children}
    </ArticleWorkspaceContext.Provider>
  );
  if (!open)
    return (
      <div ref={inline} data-history-scope={scope} className={styles.inline}>
        {content}
      </div>
    );
  const title = t(guide ? "widgets.config.feature_guide" : "widgets.article.fullTitle");
  const close = t("widgets.article.collapse");
  return createPortal(
    <section
      ref={dialogRef}
      className={styles.dialog}
      dir={direction}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabIndex={-1}
      data-history-scope={scope}
      data-history-surface=""
      {...history?.boundaryProps}
      onBlurCapture={(event) => {
        const editor = event.target;
        if (editor instanceof HTMLElement && editor.isContentEditable) {
          const saved = captureHistoryTarget(event.currentTarget, editor);
          if (saved.selection) bookmark.current = saved;
        }
      }}
    >
      <header className={styles.header} inert={confirming}>
        <div className={styles.row}>
          <h2>
            <FileText aria-hidden size={19} />
            {title}
          </h2>
          {history?.controls}
          <button
            type="button"
            className={styles.close}
            title={close}
            aria-label={close}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => requestClose("close-button")}
          >
            <Minimize2 aria-hidden size={18} />
            <span>{close}</span>
          </button>
        </div>
        <div ref={setHost} className={styles.tools} data-history-for={activeId} />
      </header>
      <div className={styles.scroller} data-history-scroll="">
        <div className={styles.paper}>{content}</div>
      </div>
    </section>,
    document.body
  );
}
