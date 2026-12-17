export interface EditorDirtySource {
  id: string;
  label: string;
  dirty: boolean;
}

export interface EditorBaselineOptions {
  emptyStringAsUndefined?: readonly string[];
}

const undefinedValue = Symbol("editor-undefined-value");

export function activeDirtySources(
  sources: readonly EditorDirtySource[]
): readonly EditorDirtySource[] {
  return sources.filter((source) => source.dirty);
}

export function sameEditorBaseline(
  current: unknown,
  saved: unknown,
  options: EditorBaselineOptions = {}
): boolean {
  const optionalEmptyPaths = new Set(options.emptyStringAsUndefined ?? []);
  return (
    stableEditorValue(current, optionalEmptyPaths) === stableEditorValue(saved, optionalEmptyPaths)
  );
}

function stableEditorValue(value: unknown, optionalEmptyPaths: ReadonlySet<string>): string {
  return JSON.stringify(normalizeEditorValue(value, optionalEmptyPaths, ""));
}

function normalizeEditorValue(
  value: unknown,
  optionalEmptyPaths: ReadonlySet<string>,
  path: string
): unknown {
  if (value === "" && optionalEmptyPaths.has(path)) return undefinedValue;
  if (value === undefined) return undefinedValue;
  if (value === null || typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;

  if (Array.isArray(value)) {
    return value.map((item, index) => {
      const normalized = normalizeEditorValue(item, optionalEmptyPaths, joinPath(path, index));
      return normalized === undefinedValue ? null : normalized;
    });
  }

  if (typeof value === "object") {
    const normalized: Record<string, unknown> = {};
    for (const key of Object.keys(value as Record<string, unknown>).sort()) {
      const item = normalizeEditorValue(
        (value as Record<string, unknown>)[key],
        optionalEmptyPaths,
        joinPath(path, key)
      );
      if (item !== undefinedValue) normalized[key] = item;
    }
    return normalized;
  }

  return String(value);
}

function joinPath(path: string, segment: string | number) {
  return path ? `${path}.${segment}` : String(segment);
}
