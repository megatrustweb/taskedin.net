"use client";

import { ArticleToolbar } from "./article-toolbar";
import { ItemCardOpenContext } from "../../../../components/widgets/sortable-item-cards";
import { useContext, useLayoutEffect, useRef, useState, type ComponentProps } from "react";
import { createPortal } from "react-dom";
import { ArticleWorkspaceContext } from "./article-workspace";
import type { RichTextEditor } from "../../../../components/rich-text-editor";
import { Button, Field } from "../../../../components/ui";
import { useAdminI18n } from "../../../../i18n/admin-i18n-provider";
import {
  articleLink,
  articleMarkup,
  currentArticleRange,
  readArticleFragment,
  restoreArticleRange,
  splitVisualArticle
} from "./article-editing-dom";
import {
  activeFormats,
  applyFormat,
  changeLink,
  linkAtSelection,
  pasteArticle,
  type ArticleFormat
} from "./article-formatting";
import styles from "./article-prose.module.css";

function wordCount(value: string) {
  return (
    value
      .replace(/<\/?(?:strong|em|a|u)\b[^>]*>/gi, "")
      .replace(/<[^>]*>|&nbsp;/gi, " ")
      .match(/\S+/gu)?.length ?? 0
  );
}

export function ArticleRichTextEditor({
  direction = "ltr",
  error,
  id,
  label,
  value,
  onChange,
  insertImage,
  toolbarEnd
}: ComponentProps<typeof RichTextEditor>) {
  const { t, number } = useAdminI18n();
  const workspace = useContext(ArticleWorkspaceContext);
  const visible = useContext(ItemCardOpenContext);
  const root = useRef<HTMLDivElement>(null);
  const lastValue = useRef<string | null>(null);
  const saved = useRef<Range | null>(null);
  const [active, setActive] = useState<ArticleFormat[]>([]);
  const [url, setUrl] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [unavailable, setUnavailable] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Plain text is available on the server. Markup is decoded only in an
  // inert fragment on the client, never as React children during typing.
  const [initialText] = useState(() => (/[<&]/.test(value) ? "" : value));

  useLayoutEffect(() => {
    const editor = root.current;
    if (!editor || lastValue.current === value) return;
    editor.replaceChildren(readArticleFragment(value));
    saved.current = null;
    lastValue.current = value;
    setActive([]);
    setUrl(null);
  }, [value]);

  function remember() {
    const editor = root.current;
    if (!editor) return;
    const selected = currentArticleRange(editor);
    if (!selected) return;
    saved.current = selected;
    const next = activeFormats(editor);
    setActive((previous) => (previous.join() === next.join() ? previous : next));
  }

  function sync() {
    const editor = root.current;
    if (!editor) return;
    remember();
    const html = articleMarkup(editor);
    if (html === lastValue.current) return;
    lastValue.current = html;
    onChange(html);
  }

  function perform(command: (editor: HTMLElement) => boolean) {
    const editor = root.current;
    if (!editor) return;
    restoreArticleRange(editor, saved.current);
    setUnavailable(!command(editor));
    sync();
  }

  function toggleLink() {
    const editor = root.current;
    if (!editor) return;
    setInvalid(false);
    if (url !== null) {
      setUrl(null);
      restoreArticleRange(editor, saved.current);
      return;
    }
    restoreArticleRange(editor, saved.current);
    remember();
    setUrl(linkAtSelection(editor)?.getAttribute("href") ?? "");
    requestAnimationFrame(() => input.current?.select());
  }

  function applyLink(remove = false) {
    const href = remove ? null : articleLink(url ?? "");
    if (!href && !remove) return setInvalid(true);
    setUrl(null);
    perform((editor) => changeLink(editor, href));
  }

  function format(key: ArticleFormat) {
    if (key === "link") return toggleLink();
    setUrl(null);
    perform((editor) => applyFormat(editor, key, t));
  }

  function chooseImage() {
    const editor = root.current,
      range = saved.current;
    setUrl(null);
    insertImage?.at(
      editor && range && editor.contains(range.commonAncestorContainer)
        ? splitVisualArticle(editor, range)
        : value.length
    );
  }

  const tools = (
    <>
      <ArticleToolbar
        disabled={!visible}
        onExpand={
          workspace && !workspace.expanded
            ? () => {
                if (root.current) workspace.expand(root.current);
              }
            : undefined
        }
        label={label}
        insertImage={insertImage}
        toolbarEnd={toolbarEnd}
        active={active}
        linkOpen={url !== null}
        format={format}
        chooseImage={chooseImage}
      />
      {visible && url !== null && (
        <div className={styles.linkPanel} role="group" aria-label={t("common.editor.link")}>
          <input
            data-history-local
            ref={input}
            dir="ltr"
            type="text"
            inputMode="url"
            aria-label={t("widgets.article.linkUrl")}
            id={id + "-link"}
            placeholder={t("widgets.article.linkUrl")}
            value={url}
            aria-invalid={invalid || undefined}
            maxLength={2048}
            onChange={(event) => {
              setInvalid(false);
              setUrl(event.target.value);
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === "Escape") {
                event.preventDefault();
                event.stopPropagation();
                if (event.key === "Enter") applyLink();
                else toggleLink();
              }
            }}
          />
          <Button type="button" onClick={() => applyLink()}>
            {t("widgets.article.applyLink")}
          </Button>
          {active.includes("link") && (
            <Button type="button" variant="secondary" onClick={() => applyLink(true)}>
              {t("widgets.article.removeLink")}
            </Button>
          )}
          <Button type="button" variant="secondary" onClick={toggleLink}>
            {t("common.actions.cancel")}
          </Button>
          {invalid && (
            <small role="alert" className="field-error">
              {t("widgets.article.linkError")}
            </small>
          )}
        </div>
      )}
    </>
  );
  return (
    <Field
      className="rich-text-field"
      error={error}
      errorId={error && id ? id + "-error" : undefined}
      htmlFor={id}
      label={label}
    >
      <div className={"rich-text-editor-shell " + styles.shell}>
        {workspace?.expanded
          ? workspace.host && workspace.activeId === id
            ? createPortal(tools, workspace.host)
            : null
          : tools}
        <div
          ref={root}
          tabIndex={0}
          onFocus={() => {
            if (id && workspace?.expanded) workspace.activate(id);
          }}
          role="textbox"
          aria-multiline="true"
          contentEditable
          suppressContentEditableWarning
          id={id}
          dir={direction}
          lang={direction === "rtl" ? "ar" : "en"}
          aria-label={t("common.editor.content", { label })}
          aria-invalid={Boolean(error) || undefined}
          aria-describedby={error && id ? id + "-error" : undefined}
          className={"rich-text-editor " + styles.editor}
          onInput={(event) => {
            if (!(event.nativeEvent as InputEvent).isComposing) sync();
          }}
          onCompositionEnd={sync}
          onSelect={remember}
          onKeyUp={remember}
          onPointerUp={remember}
          onBlur={remember}
          onPaste={(event) => {
            event.preventDefault();
            setUnavailable(!pasteArticle(event.clipboardData));
            sync();
          }}
          onDrop={(event) => event.preventDefault()}
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest("a"))
              event.preventDefault();
          }}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
              event.preventDefault();
              remember();
              toggleLink();
            }
          }}
        >
          {initialText}
        </div>
        <div className={styles.status}>
          <span>{t("widgets.article.wordCount", { count: number(wordCount(value)) })}</span>
          {unavailable && <small role="status">{t("widgets.article.unsupportedFormat")}</small>}
        </div>
      </div>
    </Field>
  );
}
