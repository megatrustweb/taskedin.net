const spreadsheetFormulaPrefixes = new Set(["=", "+", "-", "@"]) as ReadonlySet<string>;

function startsWithSpreadsheetFormula(value: string): boolean {
  let index = 0;
  while (index < value.length && value.charCodeAt(index) <= 0x20) {
    index += 1;
  }
  return spreadsheetFormulaPrefixes.has(value[index] ?? "");
}

export function csvSpreadsheetCell(value: unknown): string {
  const source = String(value);
  const inert = startsWithSpreadsheetFormula(source) ? `'${source}` : source;
  return `"${inert.replaceAll('"', '""')}"`;
}
