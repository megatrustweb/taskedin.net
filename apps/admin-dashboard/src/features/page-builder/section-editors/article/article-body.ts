import {
  articleMediaLimit,
  articleRowSize,
  type PublicMedia
} from "@taskedin/shared-types-validation";
import type { PageBuilderJsonObject, PageBuilderJsonValue } from "../../types";

export const figureLimit = articleMediaLimit;

export type ArticleAsset = {
  mediaId: string;
  alt?: string;
  caption?: string;
};

export function articleAsset(image: PublicMedia, language: "ar" | "en"): ArticleAsset {
  const alt = language === "ar" ? image.altTextAr : image.altTextEn;
  const caption = language === "ar" ? image.captionAr : image.captionEn;
  return { mediaId: image.id, ...(alt && { alt }), ...(caption && { caption }) };
}

export type ArticleFigure = ArticleAsset & {
  companions?: ArticleAsset[];
  html?: string;
};

export type ArticleBody = {
  html: string;
  figures: ArticleFigure[];
};

function readAsset(item: PageBuilderJsonValue): ArticleAsset | null {
  if (!item || typeof item !== "object" || Array.isArray(item) || typeof item.mediaId !== "string")
    return null;
  const { mediaId, alt, caption } = item;
  return {
    mediaId,
    ...(typeof alt === "string" && { alt }),
    ...(typeof caption === "string" && { caption })
  };
}

export function readArticleBody(content: PageBuilderJsonObject): ArticleBody {
  const figures: ArticleFigure[] = [];
  if (Array.isArray(content.figures)) {
    for (const item of content.figures) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const asset = readAsset(item);
      if (!asset) continue;
      const { companions, html } = item;
      const rest = Array.isArray(companions)
        ? companions.slice(0, articleRowSize - 1).flatMap((entry) => readAsset(entry) ?? [])
        : [];
      figures.push({
        ...asset,
        ...(rest.length > 0 && { companions: rest }),
        ...(typeof html === "string" && { html })
      });
    }
  }
  return { html: typeof content.html === "string" ? content.html : "", figures };
}

export function figureAssets({ companions, mediaId, alt, caption }: ArticleFigure): ArticleAsset[] {
  const first = {
    mediaId,
    ...(alt !== undefined && { alt }),
    ...(caption !== undefined && { caption })
  };
  return [first, ...(companions ?? [])];
}

export function mediaCount(body: ArticleBody) {
  return body.figures.reduce((count, item) => count + 1 + (item.companions?.length ?? 0), 0);
}

export function replaceRow(body: ArticleBody, index: number, assets: ArticleAsset[]): ArticleBody {
  const previous = body.figures[index];
  if (!previous || assets.length > articleRowSize || assets.some((asset) => !asset.mediaId))
    return body;
  if (assets.length === 0) return removeFigure(body, index);
  if (mediaCount(body) + assets.length - figureAssets(previous).length > figureLimit) return body;
  const [first, ...companions] = assets;
  const row = {
    ...first,
    ...(companions.length && { companions }),
    ...(previous.html !== undefined && { html: previous.html })
  };
  return { ...body, figures: body.figures.map((item, i) => (i === index ? row : item)) };
}

// Source-based editors supply offsets. Keep compound structures (lists, tables, links)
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

// Preserve authored text in each language. Add library defaults at the same
// position, or append it after the last paragraph when the other article is shorter.
export function reuseFigureImage(
  body: ArticleBody,
  index: number,
  mediaId: string,
  slot = 0,
  defaults?: ArticleAsset
): ArticleBody {
  if (!mediaId || index < 0 || index >= figureLimit) return body;
  if (body.figures[index]) {
    const assets = figureAssets(body.figures[index]);
    const target = Math.min(slot, assets.length);
    assets[target] = { ...defaults, ...assets[target], mediaId };
    return replaceRow(body, index, assets);
  }
  if (mediaCount(body) >= figureLimit) return body;
  return { ...body, figures: [...body.figures, { ...defaults, mediaId }] };
}

// Index 0 is the introduction. Each subsequent text follows the preceding figure.
export function insertFigure(
  body: ArticleBody,
  index: number,
  position: number | readonly [string, string],
  mediaId: string
): ArticleBody {
  if (!mediaId || mediaCount(body) >= figureLimit || index < 0 || index > body.figures.length)
    return body;
  const source = index === 0 ? body.html : (body.figures[index - 1].html ?? "");
  // Visual selections can split nested inline formatting into two valid fragments.
  const [before, after] =
    typeof position === "number" ? splitArticleText(source, position) : position;
  const figures = [...body.figures];
  if (index > 0) figures[index - 1] = { ...figures[index - 1], html: before };
  figures.splice(index, 0, { mediaId, html: after });
  return { html: index === 0 ? before : body.html, figures };
}

// A multi-selection adds consecutive rows at the caret. Only the last
// row owns the trailing paragraph. Undo returns the whole selection at once.
export function insertRows(
  body: ArticleBody,
  index: number,
  position: number | readonly [string, string],
  input: (string | ArticleAsset)[]
) {
  const mediaIds = input.map((item) => (typeof item === "string" ? { mediaId: item } : item));
  if (
    !mediaIds.length ||
    mediaIds.some(({ mediaId }) => !mediaId) ||
    mediaCount(body) + mediaIds.length > figureLimit
  )
    return body;
  const next = insertFigure(body, index, position, mediaIds[0].mediaId);
  if (next === body) return next;
  const rows: ArticleFigure[] = [];
  for (let start = 0; start < mediaIds.length; start += articleRowSize) {
    const [asset, ...rest] = mediaIds.slice(start, start + articleRowSize);
    rows.push({
      ...asset,
      ...(rest.length > 0 && { companions: rest })
    });
  }
  rows[rows.length - 1].html = next.figures[index].html ?? "";
  next.figures.splice(index, 1, ...rows);
  return next;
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
