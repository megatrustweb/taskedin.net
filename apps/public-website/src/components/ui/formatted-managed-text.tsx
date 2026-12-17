import {
  sanitizePublicHttpUrl,
  sanitizePublicInternalUrl
} from "@taskedin/shared-types-validation/public-url-sanitizers";
import { Fragment, type ReactNode } from "react";

import type { MotionSectionPreset } from "../../lib/motion-policy";
import { ManagedText } from "./managed-text";

type FormattedTextListBlock = {
  kind: "ordered-list" | "unordered-list";
  items: string[];
};

export type FormattedTextBlock = { kind: "paragraph"; text: string } | FormattedTextListBlock;

function appendList(blocks: FormattedTextBlock[], list: FormattedTextListBlock | null) {
  if (list?.items.length) blocks.push(list);
}

export function parseFormattedTextBlocks(value: string): FormattedTextBlock[] {
  const blocks: FormattedTextBlock[] = [];
  const lines = value.replace(/\r\n?/g, "\n").split("\n");
  let list: FormattedTextListBlock | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      appendList(blocks, list);
      list = null;
      continue;
    }

    const unordered = line.match(/^[-*]\s+(.+)$/);
    const ordered = line.match(/^\d+[.)]\s+(.+)$/);
    if (unordered || ordered) {
      const kind = ordered ? "ordered-list" : "unordered-list";
      const item = (ordered?.[1] ?? unordered?.[1] ?? "").trim();
      if (!list || list.kind !== kind) {
        appendList(blocks, list);
        list = { kind, items: [] };
      }
      if (item) list.items.push(item);
      continue;
    }

    appendList(blocks, list);
    list = null;
    blocks.push({ kind: "paragraph", text: line });
  }

  appendList(blocks, list);
  return blocks;
}

const inlineTokenPattern = /(\[[^\]\n]+\]\([^\s)]+\)|\*\*[^*\n]+\*\*|__[^_\n]+__|\*[^*\n]+\*)/g;

function safeLink(value: string) {
  return value.startsWith("/") ? sanitizePublicInternalUrl(value) : sanitizePublicHttpUrl(value);
}

function InlineFormattedText({
  intensity,
  sectionMotion,
  text
}: Readonly<{
  intensity: number;
  sectionMotion: MotionSectionPreset;
  text: string;
}>) {
  const tokens = text.split(inlineTokenPattern).filter(Boolean);

  return tokens.map((token, index) => {
    const child = (value: string): ReactNode => (
      <ManagedText intensity={intensity} sectionMotion={sectionMotion} text={value} />
    );
    const link = token.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link?.[1] && link[2]) {
      const href = safeLink(link[2]);
      return href ? (
        <a
          href={href}
          key={`link-${index}`}
          rel={href.startsWith("/") ? undefined : "noreferrer"}
          target={href.startsWith("/") ? undefined : "_blank"}
        >
          {child(link[1])}
        </a>
      ) : (
        <Fragment key={`invalid-link-${index}`}>{child(link[1])}</Fragment>
      );
    }
    if (token.startsWith("**") && token.endsWith("**")) {
      return <strong key={`bold-${index}`}>{child(token.slice(2, -2))}</strong>;
    }
    if (token.startsWith("__") && token.endsWith("__")) {
      return <u key={`underline-${index}`}>{child(token.slice(2, -2))}</u>;
    }
    if (token.startsWith("*") && token.endsWith("*")) {
      return <em key={`italic-${index}`}>{child(token.slice(1, -1))}</em>;
    }
    return <Fragment key={`text-${index}`}>{child(token)}</Fragment>;
  });
}

export function FormattedManagedText({
  className,
  intensity = 100,
  sectionMotion = "reveal",
  text
}: Readonly<{
  className?: string;
  intensity?: number;
  sectionMotion?: MotionSectionPreset;
  text: string;
}>) {
  const blocks = parseFormattedTextBlocks(text);
  if (!blocks.length) return null;

  return (
    <div className={`cms-formatted-text${className ? ` ${className}` : ""}`}>
      {blocks.map((block, index) => {
        if (block.kind === "paragraph") {
          return (
            <p key={`paragraph-${index}`}>
              <InlineFormattedText
                intensity={intensity}
                sectionMotion={sectionMotion}
                text={block.text}
              />
            </p>
          );
        }
        const List = block.kind === "ordered-list" ? "ol" : "ul";
        return (
          <List key={`${block.kind}-${index}`}>
            {block.items.map((item, itemIndex) => (
              <li key={`${item}-${itemIndex}`}>
                <InlineFormattedText
                  intensity={intensity}
                  sectionMotion={sectionMotion}
                  text={item}
                />
              </li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
