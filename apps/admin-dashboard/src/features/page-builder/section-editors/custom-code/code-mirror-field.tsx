"use client";

import { css } from "@codemirror/lang-css";
import { html } from "@codemirror/lang-html";
import { javascript } from "@codemirror/lang-javascript";
import { basicSetup, EditorView } from "codemirror";
import { useEffect, useRef } from "react";

import styles from "./custom-code-editor.module.css";

export type CodeMirrorLanguage = "html" | "css" | "javascript";

export function getCodeMirrorLanguageExtension(language: CodeMirrorLanguage) {
  if (language === "html") return html();
  if (language === "css") return css();
  return javascript();
}

export function CodeMirrorField({
  error,
  help,
  id,
  label,
  language,
  onChange,
  value
}: Readonly<{
  error?: string;
  help: string;
  id: string;
  label: string;
  language: CodeMirrorLanguage;
  onChange: (value: string) => void;
  value: string;
}>) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const syncingRef = useRef(false);
  const helpId = `${id}-help`;
  const errorId = `${id}-error`;
  const describedBy = `${helpId}${error ? ` ${errorId}` : ""}`;
  const accessibilityRef = useRef({ describedBy, error, id, label });
  accessibilityRef.current = { describedBy, error, id, label };

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const accessibility = accessibilityRef.current;
    const view = new EditorView({
      doc: value,
      extensions: [
        basicSetup,
        getCodeMirrorLanguageExtension(language),
        EditorView.lineWrapping,
        EditorView.theme(
          {
            "&": {
              backgroundColor: "var(--admin-color-surface-raised)",
              color: "var(--admin-color-text)"
            },
            "&.cm-focused .cm-cursor": { borderLeftColor: "var(--primary)" },
            "&.cm-focused .cm-selectionBackground, ::selection": {
              backgroundColor: "var(--admin-color-active)"
            },
            ".cm-activeLine, .cm-activeLineGutter": {
              backgroundColor: "var(--admin-color-hover)"
            },
            ".cm-gutters": {
              backgroundColor: "var(--admin-color-surface-soft)",
              borderRightColor: "var(--admin-color-border-strong)",
              color: "var(--admin-color-text-muted)"
            }
          },
          { dark: true }
        ),
        EditorView.contentAttributes.of({
          "aria-describedby": accessibility.describedBy,
          "aria-invalid": accessibility.error ? "true" : "false",
          "aria-label": accessibility.label,
          dir: "ltr",
          id: accessibility.id
        }),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !syncingRef.current) {
            onChangeRef.current(update.state.doc.toString());
          }
        })
      ],
      parent: host
    });
    viewRef.current = view;
    return () => {
      viewRef.current = null;
      view.destroy();
    };
  }, [language]);

  useEffect(() => {
    const content = viewRef.current?.contentDOM;
    if (!content) return;
    content.id = id;
    content.dir = "ltr";
    content.setAttribute("aria-describedby", describedBy);
    content.setAttribute("aria-invalid", error ? "true" : "false");
    content.setAttribute("aria-label", label);
  }, [describedBy, error, id, label]);

  useEffect(() => {
    const view = viewRef.current;
    if (!view || view.state.doc.toString() === value) return;
    syncingRef.current = true;
    view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
    syncingRef.current = false;
  }, [value]);

  return (
    <div className={styles.codeField}>
      <label className={styles.fieldLabel} htmlFor={id}>
        {label}
      </label>
      <p className={styles.fieldHelp} id={helpId}>
        {help}
      </p>
      <div
        aria-describedby={describedBy}
        aria-invalid={Boolean(error) || undefined}
        aria-label={label}
        className={styles.codeMirrorHost}
        data-code-language={language}
        dir="ltr"
        ref={hostRef}
      />
      {error ? (
        <p className={styles.fieldError} id={errorId}>
          {error}
        </p>
      ) : null}
    </div>
  );
}
