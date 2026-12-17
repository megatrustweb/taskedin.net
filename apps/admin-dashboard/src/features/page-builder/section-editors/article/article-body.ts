import type { PageBuilderJsonObject } from "../../types";

export const figureLimit = 20;

export type ArticleFigure = {
  mediaId: string;
  alt?: string;
  caption?: string;
  html?: string;
};

export type ArticleBody = {
  html: string;
  figures: ArticleFigure[];
};

export function readArticleBody(content: PageBuilderJsonObject): ArticleBody {
  const figures: ArticleFigure[] = [];
  if (Array.isArray(content.figures)) {
    for (const item of content.figures) {
      if (
        !item ||
        typeof item !== "object" ||
        Array.isArray(item) ||
        typeof item.mediaId !== "string"
      )
        continue;
      const { mediaId, alt, caption, html } = item;
      figures.push({
        mediaId,
        ...(typeof alt === "string" && { alt }),
        ...(typeof caption === "string" && { caption }),
        ...(typeof html === "string" && { html })
      });
    }
  }
  return { html: typeof content.html === "string" ? content.html : "", figures };
}

// The editor stores source offsets. Keep compound structures (lists, tables, links)
// together and split plain paragraphs only at a text boundary. Never parse into a DOM.
export function splitArticleText(html: string, offset: number): [string, string] {
  if (offset <= 0) return ["", html];
  if (offset >= html.length) return [html, ""];
  let at = offset;
  if (/[\uDC00-\uDFFF]/.test(html[at])) at++;
  const open: string[] = [];
  for (const token of html.matchAll(/<(\/?)([a-z\d]+)\b[^<>]*>|&(?:#\d+|#x[\da-f]+|[a-z]+);/gi)) {
    const start = token.index;
    if (start >= at) {
      if (!open.length) break;
      if (open.length === 1 && open[0] === "p" && start > at) {
        return [html.slice(0, at) + "</p>", "<p>" + html.slice(at)];
      }
    }
    const end = start + token[0].length;
    if (token[2]) {
      const name = token[2].toLowerCase();
      if (token[1] === "/") {
        if (open.pop() !== name) return [html, ""];
      } else if (name !== "br" && !token[0].endsWith("/>")) {
        open.push(name);
      }
    }
    if (end >= at) at = end;
  }
  if (open.length) return [html, ""];
  return [html.slice(0, at), html.slice(at)];
}

export function updateFigure(
  body: ArticleBody,
  index: number,
  patch: Partial<ArticleFigure>
): ArticleBody {
  return {
    ...body,
    figures: body.figures.map((item, i) => (i === index ? { ...item, ...patch } : item))
  };
}

// Index 0 is the introduction. Each subsequent text follows the preceding figure.
export function insertFigure(
  body: ArticleBody,
  index: number,
  offset: number,
  mediaId: string
): ArticleBody {
  if (!mediaId || body.figures.length >= figureLimit || index < 0 || index > body.figures.length)
    return body;
  const source = index === 0 ? body.html : (body.figures[index - 1].html ?? "");
  const [before, after] = splitArticleText(source, offset);
  const figures = [...body.figures];
  if (index > 0) figures[index - 1] = { ...figures[index - 1], html: before };
  figures.splice(index, 0, { mediaId, html: after });
  return { html: index === 0 ? before : body.html, figures };
}

export function removeFigure(body: ArticleBody, index: number): ArticleBody {
  if (!body.figures[index]) return body;
  const figures = [...body.figures];
  const [removed] = figures.splice(index, 1);
  const before = index === 0 ? body.html : figures[index - 1].html;
  const after = removed.html ?? "";
  const separate = before && after && !/[\s>]$/.test(before) && !/^[\s<]/.test(after);
  const html = (before ?? "") + (separate ? "\n" : "") + after;
  if (index > 0) figures[index - 1] = { ...figures[index - 1], html };
  return { html: index === 0 ? html : body.html, figures };
}

// Move the image and its description, leaving the article paragraphs in reading order.
export function moveFigure(body: ArticleBody, from: number, to: number): ArticleBody {
  if (!body.figures[from] || !body.figures[to]) return body;
  const figures = [...body.figures];
  const [image] = figures.splice(from, 1);
  figures.splice(to, 0, image);
  return {
    ...body,
    figures: figures.map((item, index) => ({ ...item, html: body.figures[index].html ?? "" }))
  };
}
