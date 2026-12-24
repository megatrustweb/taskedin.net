"use client";

import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  LinkIcon,
  List,
  ListOrdered,
  Quote,
  Table2,
  Underline
} from "lucide-react";
import { useRef, type ReactNode } from "react";
import { useOptionalAdminI18n } from "../i18n/admin-i18n-provider";
import { Button, Field } from "./ui";

export function sanitizeRichTextHtml(value: string) {
  return value
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/\son\w+="[^"]*"/gi, "")
    .replace(/\son\w+='[^']*'/gi, "")
    .replace(/javascript:/gi, "");
}

export function RichTextEditor({
  direction = "ltr",
  error,
  id,
  label,
  value,
  onChange,
  insertImage,
  toolbarEnd
}: Readonly<{
  direction?: "ltr" | "rtl";
  error?: string;
  id?: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  insertImage?: {
    label: string;
    disabled: boolean;
    at: (position: number | readonly [string, string]) => void;
  };
  toolbarEnd?: ReactNode;
}>) {
  const { t } = useOptionalAdminI18n();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const hasFocused = useRef(false);

  function wrap(open: string, close: string) {
    const input = textareaRef.current;
    if (!input) return;
    const selected =
      value.slice(input.selectionStart, input.selectionEnd) || t("common.editor.fallback.text");
    const next = `${value.slice(0, input.selectionStart)}${open}${selected}${close}${value.slice(
      input.selectionEnd
    )}`;
    onChange(sanitizeRichTextHtml(next));
  }

  return (
    <Field
      className="rich-text-field"
      error={error}
      errorId={error && id ? `${id}-error` : undefined}
      htmlFor={id}
      label={label}
    >
      <div className="rich-text-editor-shell">
        <div
          aria-label={t("common.editor.formatting", { label })}
          className="rich-text-toolbar"
          role="toolbar"
        >
          <div className="rich-text-toolbar__tools">
            {insertImage ? (
              <Button
                aria-label={insertImage.label}
                disabled={insertImage.disabled}
                onClick={() =>
                  insertImage.at(
                    hasFocused.current && textareaRef.current
                      ? textareaRef.current.selectionStart
                      : value.length
                  )
                }
                title={insertImage.label}
                type="button"
                variant="secondary"
              >
                <ImagePlus aria-hidden size={16} />
                {insertImage.label}
              </Button>
            ) : null}
            <Button
              aria-label={t("common.editor.heading")}
              onClick={() => wrap("<h2>", "</h2>")}
              title={t("common.editor.heading")}
              type="button"
              variant="secondary"
            >
              <Heading2 aria-hidden size={16} />
            </Button>
            <Button
              aria-label={t("common.editor.subheading")}
              onClick={() => wrap("<h3>", "</h3>")}
              title={t("common.editor.subheading")}
              type="button"
              variant="secondary"
            >
              <Heading3 aria-hidden size={16} />
            </Button>
            <Button
              aria-label={t("common.editor.bold")}
              onClick={() => wrap("<strong>", "</strong>")}
              title={t("common.editor.bold")}
              type="button"
              variant="secondary"
            >
              <Bold aria-hidden size={16} />
            </Button>
            <Button
              aria-label={t("common.editor.italic")}
              onClick={() => wrap("<em>", "</em>")}
              title={t("common.editor.italic")}
              type="button"
              variant="secondary"
            >
              <Italic aria-hidden size={16} />
            </Button>
            <Button
              aria-label={t("common.editor.underline")}
              onClick={() => wrap("<u>", "</u>")}
              title={t("common.editor.underline")}
              type="button"
              variant="secondary"
            >
              <Underline aria-hidden size={16} />
            </Button>
            <Button
              aria-label={t("common.editor.bulletedList")}
              onClick={() => wrap("<ul><li>", "</li></ul>")}
              title={t("common.editor.bulletedList")}
              type="button"
              variant="secondary"
            >
              <List aria-hidden size={16} />
            </Button>
            <Button
              aria-label={t("common.editor.numberedList")}
              onClick={() => wrap("<ol><li>", "</li></ol>")}
              title={t("common.editor.numberedList")}
              type="button"
              variant="secondary"
            >
              <ListOrdered aria-hidden size={16} />
            </Button>
            <Button
              aria-label={t("common.editor.note")}
              onClick={() => wrap("<blockquote>", "</blockquote>")}
              title={t("common.editor.note")}
              type="button"
              variant="secondary"
            >
              <Quote aria-hidden size={16} />
            </Button>
            <Button
              aria-label={t("common.editor.link")}
              onClick={() => wrap('<a href="/contact-us">', "</a>")}
              title={t("common.editor.link")}
              type="button"
              variant="secondary"
            >
              <LinkIcon aria-hidden size={16} />
            </Button>
            <Button
              aria-label={t("common.editor.accessibleTable")}
              onClick={() =>
                wrap(
                  `<table><caption>${t("common.editor.tableCaption")}</caption><thead><tr><th scope="col">${t("common.editor.tableHeader")}</th></tr></thead><tbody><tr><td>`,
                  "</td></tr></tbody></table>"
                )
              }
              title={t("common.editor.accessibleTable")}
              type="button"
              variant="secondary"
            >
              <Table2 aria-hidden size={16} />
            </Button>
          </div>
          {toolbarEnd ? <div className="rich-text-toolbar__end">{toolbarEnd}</div> : null}
        </div>
        <textarea
          aria-describedby={error && id ? `${id}-error` : undefined}
          aria-invalid={Boolean(error) || undefined}
          aria-label={t("common.editor.content", { label })}
          className="rich-text-editor"
          dir={direction}
          id={id}
          onChange={(event) => onChange(sanitizeRichTextHtml(event.target.value))}
          onFocus={() => {
            hasFocused.current = true;
          }}
          ref={textareaRef}
          value={value}
        />
      </div>
    </Field>
  );
}
