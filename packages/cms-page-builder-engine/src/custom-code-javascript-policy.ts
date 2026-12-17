export function containsDynamicImport(source: string): boolean {
  return scanCode(source, 0, false).found;
}

function scanCode(
  source: string,
  start: number,
  stopAtClosingBrace: boolean
): { found: boolean; index: number } {
  let index = start;
  let braceDepth = stopAtClosingBrace ? 1 : 0;
  let canStartRegex = true;

  while (index < source.length) {
    const character = source[index]!;
    const next = source[index + 1];

    if (character === "'" || character === '"') {
      index = skipQuoted(source, index, character);
      canStartRegex = false;
      continue;
    }
    if (character === "`") {
      const template = scanTemplate(source, index + 1);
      if (template.found) return template;
      index = template.index;
      canStartRegex = false;
      continue;
    }
    if (character === "/" && next === "/") {
      index = skipLineComment(source, index + 2);
      continue;
    }
    if (character === "/" && next === "*") {
      index = skipBlockComment(source, index + 2);
      continue;
    }
    if (character === "/" && canStartRegex) {
      index = skipRegularExpression(source, index + 1);
      canStartRegex = false;
      continue;
    }
    if (isIdentifierStart(character)) {
      const identifierStart = index;
      index = skipIdentifier(source, index + 1);
      const identifier = source.slice(identifierStart, index);
      if (identifier === "import" && previousCodeCharacter(source, identifierStart) !== ".") {
        const callStart = skipTrivia(source, index);
        if (source[callStart] === "(") return { found: true, index: callStart };
      }
      canStartRegex = false;
      continue;
    }
    if (/\d/.test(character)) {
      index = skipNumber(source, index + 1);
      canStartRegex = false;
      continue;
    }
    if (character === "{") {
      braceDepth += 1;
      canStartRegex = true;
      index += 1;
      continue;
    }
    if (character === "}") {
      if (stopAtClosingBrace && --braceDepth === 0) return { found: false, index: index + 1 };
      canStartRegex = false;
      index += 1;
      continue;
    }

    if (!/\s/.test(character)) {
      canStartRegex = "([=,:;!?&|+-*%^~<>".includes(character);
    }
    index += 1;
  }
  return { found: false, index };
}

function scanTemplate(source: string, start: number): { found: boolean; index: number } {
  let index = start;
  while (index < source.length) {
    if (source[index] === "\\") {
      index += 2;
      continue;
    }
    if (source[index] === "`") return { found: false, index: index + 1 };
    if (source[index] === "$" && source[index + 1] === "{") {
      const expression = scanCode(source, index + 2, true);
      if (expression.found) return expression;
      index = expression.index;
      continue;
    }
    index += 1;
  }
  return { found: false, index };
}

function skipQuoted(source: string, start: number, quote: string): number {
  let index = start + 1;
  while (index < source.length) {
    if (source[index] === "\\") index += 2;
    else if (source[index] === quote) return index + 1;
    else index += 1;
  }
  return index;
}

function skipRegularExpression(source: string, start: number): number {
  let index = start;
  let inCharacterClass = false;
  while (index < source.length) {
    const character = source[index]!;
    if (character === "\\") index += 2;
    else if (character === "[") {
      inCharacterClass = true;
      index += 1;
    } else if (character === "]") {
      inCharacterClass = false;
      index += 1;
    } else if (character === "/" && !inCharacterClass) {
      return skipIdentifier(source, index + 1);
    } else index += 1;
  }
  return index;
}

function skipTrivia(source: string, start: number): number {
  let index = start;
  while (index < source.length) {
    if (/\s/.test(source[index]!)) index += 1;
    else if (source[index] === "/" && source[index + 1] === "/") {
      index = skipLineComment(source, index + 2);
    } else if (source[index] === "/" && source[index + 1] === "*") {
      index = skipBlockComment(source, index + 2);
    } else break;
  }
  return index;
}

function skipLineComment(source: string, start: number): number {
  const end = source.indexOf("\n", start);
  return end === -1 ? source.length : end + 1;
}

function skipBlockComment(source: string, start: number): number {
  const end = source.indexOf("*/", start);
  return end === -1 ? source.length : end + 2;
}

function skipIdentifier(source: string, start: number): number {
  let index = start;
  while (index < source.length && /[\w$]/.test(source[index]!)) index += 1;
  return index;
}

function skipNumber(source: string, start: number): number {
  let index = start;
  while (index < source.length && /[\w.]/.test(source[index]!)) index += 1;
  return index;
}

function previousCodeCharacter(source: string, start: number): string {
  let index = start - 1;
  while (index >= 0 && /\s/.test(source[index]!)) index -= 1;
  return source[index] ?? "";
}

function isIdentifierStart(character: string): boolean {
  return /[A-Za-z_$]/.test(character);
}
