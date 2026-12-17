export const TASKEDIN_ROTATION_OPEN = "[";
export const TASKEDIN_ROTATION_CLOSE = "]";
export const TASKEDIN_ROTATION_SEPARATOR = "/";
export const TASKEDIN_ROTATION_STEP_MS = 2000;
export const TASKEDIN_HIGHLIGHT_OPEN = "<highlight>";
export const TASKEDIN_HIGHLIGHT_CLOSE = "</highlight>";

export const TASKEDIN_ROTATION_INPUT_HINT =
  "Rotate text by placing slash-separated options inside square brackets, for example: " +
  "Build [clearer plans / smarter tasks / focused teams / aligned goals]. " +
  "Use multiple groups such as [clearer / smarter] [plans / tasks] to rotate them together " +
  "every 2 seconds. Text without a valid bracket group stays static. " +
  "Use the same syntax independently in Arabic and English.";

export const TASKEDIN_HIGHLIGHT_INPUT_HINT =
  "Highlight title text with the global secondary color by wrapping it in " +
  "<highlight>...</highlight>, for example: Bring your <highlight>operational processes</highlight> " +
  "together. Rotation can also be highlighted, for example: " +
  "Build <highlight>[clearer / smarter]</highlight> plans. " +
  "Use the syntax independently in Arabic and English.";

export type ManagedRotatingTextSegment =
  | { kind: "static"; text: string; highlighted?: true }
  | { kind: "rotation"; options: string[]; highlighted?: true };

export type ParsedManagedRotatingText = {
  hasHighlight: boolean;
  hasRotation: boolean;
  segments: ManagedRotatingTextSegment[];
};

const legacyRotationOpenTag = "<taskedin-rotate>";
const legacyRotationCloseTag = "</taskedin-rotate>";
const quotePairs = new Map([
  ['"', '"'],
  ["'", "'"],
  ["“", "”"],
  ["‘", "’"],
  ["«", "»"]
]);

function rotationOptions(value: string, separators: ReadonlySet<string>) {
  const options: string[] = [];
  let buffer = "";
  let closingQuote: string | null = null;
  let escaped = false;

  const commit = () => {
    const option = buffer.trim();
    if (option) options.push(option);
    buffer = "";
  };

  for (const character of value) {
    if (escaped) {
      buffer += character;
      escaped = false;
      continue;
    }
    if (character === "\\") {
      escaped = true;
      continue;
    }
    if (closingQuote) {
      if (character === closingQuote) closingQuote = null;
      else buffer += character;
      continue;
    }
    const matchingQuote = quotePairs.get(character);
    if (matchingQuote && buffer.trim().length === 0) {
      closingQuote = matchingQuote;
      continue;
    }
    if (separators.has(character)) {
      commit();
      continue;
    }
    buffer += character;
  }
  if (escaped) buffer += "\\";
  commit();
  return options;
}

function appendStatic(segments: ManagedRotatingTextSegment[], text: string, highlighted = false) {
  if (!text) return;
  const previous = segments.at(-1);
  if (previous?.kind === "static" && Boolean(previous.highlighted) === highlighted) {
    previous.text += text;
  } else {
    segments.push({ kind: "static", text, ...(highlighted ? { highlighted: true } : {}) });
  }
}

function nextOpening(value: string, cursor: number) {
  const bracketIndex = value.indexOf(TASKEDIN_ROTATION_OPEN, cursor);
  const legacyIndex = value.indexOf(legacyRotationOpenTag, cursor);
  if (bracketIndex < 0) return legacyIndex < 0 ? null : { index: legacyIndex, syntax: "legacy" };
  if (legacyIndex < 0 || bracketIndex < legacyIndex) {
    return { index: bracketIndex, syntax: "bracket" };
  }
  return { index: legacyIndex, syntax: "legacy" };
}

function bracketClosingIndex(value: string, contentStart: number) {
  let atOptionStart = true;
  let closingQuote: string | null = null;
  let escaped = false;

  for (let index = contentStart; index < value.length; index += 1) {
    const character = value[index] ?? "";
    if (escaped) {
      escaped = false;
      atOptionStart = false;
      continue;
    }
    if (character === "\\") {
      escaped = true;
      continue;
    }
    if (closingQuote) {
      if (character === closingQuote) closingQuote = null;
      continue;
    }
    const matchingQuote = quotePairs.get(character);
    if (matchingQuote && atOptionStart) {
      closingQuote = matchingQuote;
      atOptionStart = false;
      continue;
    }
    if (character === TASKEDIN_ROTATION_CLOSE) return index;
    if (character === TASKEDIN_ROTATION_SEPARATOR) atOptionStart = true;
    else if (!/\s/.test(character)) atOptionStart = false;
  }
  return -1;
}

function appendRotationSegments(
  segments: ManagedRotatingTextSegment[],
  value: string,
  highlighted = false
) {
  let cursor = 0;

  while (cursor < value.length) {
    const opening = nextOpening(value, cursor);
    if (!opening) {
      appendStatic(segments, value.slice(cursor), highlighted);
      break;
    }
    appendStatic(segments, value.slice(cursor, opening.index), highlighted);

    if (opening.syntax === "bracket") {
      const contentStart = opening.index + TASKEDIN_ROTATION_OPEN.length;
      const closingIndex = bracketClosingIndex(value, contentStart);
      if (closingIndex < 0) {
        appendStatic(segments, TASKEDIN_ROTATION_OPEN, highlighted);
        cursor = contentStart;
        continue;
      }
      const options = rotationOptions(
        value.slice(contentStart, closingIndex),
        new Set([TASKEDIN_ROTATION_SEPARATOR])
      );
      if (options.length >= 2) {
        segments.push({ kind: "rotation", options, ...(highlighted ? { highlighted: true } : {}) });
      } else {
        appendStatic(segments, value.slice(opening.index, closingIndex + 1), highlighted);
      }
      cursor = closingIndex + TASKEDIN_ROTATION_CLOSE.length;
      continue;
    }

    const contentStart = opening.index + legacyRotationOpenTag.length;
    const closingIndex = value.indexOf(legacyRotationCloseTag, contentStart);
    if (closingIndex < 0) {
      appendStatic(segments, value.slice(opening.index), highlighted);
      break;
    }
    const options = rotationOptions(value.slice(contentStart, closingIndex), new Set([",", "،"]));
    if (options.length >= 2) {
      segments.push({ kind: "rotation", options, ...(highlighted ? { highlighted: true } : {}) });
    } else {
      appendStatic(segments, options[0] ?? "", highlighted);
    }
    cursor = closingIndex + legacyRotationCloseTag.length;
  }
}

type HighlightRange = {
  closeEnd: number;
  closeStart: number;
  contentStart: number;
  openStart: number;
};

function validHighlightRanges(value: string): HighlightRange[] | null {
  const tokenPattern = /<\/?highlight>/g;
  const ranges: HighlightRange[] = [];
  let active: Omit<HighlightRange, "closeEnd" | "closeStart"> | null = null;
  let match: RegExpExecArray | null;

  while ((match = tokenPattern.exec(value))) {
    const token = match[0];
    if (token === TASKEDIN_HIGHLIGHT_OPEN) {
      if (active) return null;
      active = {
        contentStart: match.index + TASKEDIN_HIGHLIGHT_OPEN.length,
        openStart: match.index
      };
      continue;
    }

    if (!active) return null;
    if (value.slice(active.contentStart, match.index).trim().length === 0) return null;
    ranges.push({
      ...active,
      closeEnd: match.index + TASKEDIN_HIGHLIGHT_CLOSE.length,
      closeStart: match.index
    });
    active = null;
  }

  return active ? null : ranges;
}

export function parseManagedRotatingText(value: string): ParsedManagedRotatingText {
  const segments: ManagedRotatingTextSegment[] = [];
  const highlightRanges = validHighlightRanges(value);

  if (!highlightRanges || highlightRanges.length === 0) {
    appendRotationSegments(segments, value);
  } else {
    let cursor = 0;
    for (const range of highlightRanges) {
      appendRotationSegments(segments, value.slice(cursor, range.openStart));
      appendRotationSegments(segments, value.slice(range.contentStart, range.closeStart), true);
      cursor = range.closeEnd;
    }
    appendRotationSegments(segments, value.slice(cursor));
  }

  if (segments.length === 0 && value.length === 0) segments.push({ kind: "static", text: "" });
  return {
    hasHighlight: segments.some((segment) => segment.highlighted === true),
    hasRotation: segments.some((segment) => segment.kind === "rotation"),
    segments
  };
}

export function managedRotatingTextAtStep(
  value: string | Pick<ParsedManagedRotatingText, "segments">,
  step = 0
) {
  const parsed = typeof value === "string" ? parseManagedRotatingText(value) : value;
  const safeStep = Number.isFinite(step) ? Math.max(0, Math.trunc(step)) : 0;
  return parsed.segments
    .map((segment) =>
      segment.kind === "static" ? segment.text : segment.options[safeStep % segment.options.length]
    )
    .join("");
}

export function isManagedRotatingTextField(key: string) {
  return ["description", "heading", "hubText", "subtitle", "summary", "title"].includes(key);
}

export function isManagedHighlightTextField(key: string) {
  return ["heading", "hubText", "subtitle", "title"].includes(key);
}
