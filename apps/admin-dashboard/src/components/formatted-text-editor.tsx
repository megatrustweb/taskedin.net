"use client";

import { Bold, Italic, LinkIcon, List, ListOrdered, Underline } from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";
import { Button, Field } from "./ui";

type TextDirection = "ltr" | "rtl";

function selectedText(value: string, start: number, end: number, fallback: string) {
  return value.slice(start, end) || fallback;
}

export function FormattedTextEditor({
  direction = "ltr",
  error,
  hint,
  id,
  label,
  maxLength,
  onChange,
  rows = 5,
  toolbarEnd,
  value
}: Readonly<{
  direction?: TextDirection;
  error?: string;
  hint?: string;
  id?: string;
  label: string;
  maxLength?: number;
  onChange: (value: string) => void;
  rows?: number;
  toolbarEnd?: ReactNode;
  value: string;
}>) {
  const { t } = useOptionalAdminI18n();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  function commit(input: HTMLTextAreaElement, next: string, start: number, end: number) {
    if (maxLength !== undefined && next.length > maxLength) return;
    onChange(next);
    window.requestAnimationFrame(() => {
      if (!input.isConnected) return;
      input.focus({ preventScroll: true });
      input.setSelectionRange(start, end);
    });
  }

  function replaceSelection(
    open: string,
    close: string,
    fallback = t("common.editor.fallback.text")
  ) {
    const input = textareaRef.current;
    if (!input) return;
    const start = input.selectionStart;
    const end = input.selectionEnd;
    const selected = selectedText(value, start, end, fallback);
    const before = value.slice(0, start),
      after = value.slice(end);
    if (
      open === close &&
      before.endsWith(open) &&
      after.startsWith(close) &&
      !(open === "*" && before.endsWith("**") && !before.endsWith("***"))
    ) {
      commit(
        input,
        before.slice(0, -open.length) + value.slice(start, end) + after.slice(close.length),
        start - open.length,
        end - open.length
      );
      return;
    }
    const next = before + open + selected + close + after;
    const target = start + open.length + selected.length;
    if (open === "[") commit(input, next, target + 2, target + 10);
    else commit(input, next, start + open.length, target);
  }

  function formatList(ordered: boolean) {
    const input = textareaRef.current;
    if (!input) return;
    const start = value.lastIndexOf("\n", input.selectionStart - 1) + 1;
    const nextLine = value.indexOf("\n", Math.max(input.selectionStart, input.selectionEnd - 1));
    const end = nextLine < 0 ? value.length : nextLine;
    const lines = selectedText(value, start, end, t("common.editor.fallback.listItem")).split("\n");
    const pattern = ordered ? /^\d+\.\s+/ : /^-\s+/;
    const clear = lines.every((line) => pattern.test(line));
    const formatted = lines
      .map(
        (line, i) =>
          (clear ? "" : ordered ? i + 1 + ". " : "- ") + line.replace(/^(?:\d+\.|-)\s+/, "")
      )
      .join("\n");
    commit(
      input,
      value.slice(0, start) + formatted + value.slice(end),
      start,
      start + formatted.length
    );
  }

  return (
    <Field
      className="formatted-text-field"
      error={error}
      errorId={error && id ? `${id}-error` : undefined}
      hint={hint}
      htmlFor={id}
      label={label}
    >
      <div className="formatted-text-editor">
        <div
          aria-label={t("common.editor.formatting", { label })}
          className="formatted-text-toolbar"
          role="toolbar"
        >
          <div className="formatted-text-toolbar__tools">
            <Button
              aria-label={t("common.editor.bold")}
              onClick={() => replaceSelection("**", "**")}
              title={t("common.editor.bold")}
              type="button"
              variant="secondary"
            >
              <Bold aria-hidden size={15} />
            </Button>
            <Button
              aria-label={t("common.editor.italic")}
              onClick={() => replaceSelection("*", "*")}
              title={t("common.editor.italic")}
              type="button"
              variant="secondary"
            >
              <Italic aria-hidden size={15} />
            </Button>
            <Button
              aria-label={t("common.editor.underline")}
              onClick={() => replaceSelection("__", "__")}
              title={t("common.editor.underline")}
              type="button"
              variant="secondary"
            >
              <Underline aria-hidden size={15} />
            </Button>
            <Button
              aria-label={t("common.editor.numberedList")}
              onClick={() => formatList(true)}
              title={t("common.editor.numberedList")}
              type="button"
              variant="secondary"
            >
              <ListOrdered aria-hidden size={15} />
            </Button>
            <Button
              aria-label={t("common.editor.bulletedList")}
              onClick={() => formatList(false)}
              title={t("common.editor.bulletedList")}
              type="button"
              variant="secondary"
            >
              <List aria-hidden size={15} />
            </Button>
            <Button
              aria-label={t("common.editor.link")}
              onClick={() => replaceSelection("[", "](https://)", t("common.editor.fallback.link"))}
              title={t("common.editor.link")}
              type="button"
              variant="secondary"
            >
              <LinkIcon aria-hidden size={15} />
            </Button>
          </div>
          {toolbarEnd ? <div className="formatted-text-toolbar__end">{toolbarEnd}</div> : null}
        </div>
        <textarea
          aria-describedby={error && id ? `${id}-error` : undefined}
          aria-invalid={Boolean(error) || undefined}
          aria-label={t("common.editor.content", { label })}
          className="formatted-text-editor__input"
          maxLength={maxLength}
          dir={direction}
          id={id}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (!(event.ctrlKey || event.metaKey) || event.altKey || event.nativeEvent.isComposing)
              return;
            const key = event.key.toLowerCase();
            const marker = key === "b" ? "**" : key === "i" ? "*" : key === "u" ? "__" : null;
            if (marker) {
              event.preventDefault();
              replaceSelection(marker, marker);
            }
          }}
          rows={rows}
          ref={textareaRef}
          value={value}
        />
      </div>
    </Field>
  );
}
