// Stable item ids, never array positions, own localized artwork across edits and reordering.
export type LocalizedImage = { path: string[]; mediaIdAr?: string; mediaIdEn?: string };

const configFields = new Set([
  "mediaId",
  "imageMediaId",
  "backgroundMediaId",
  "desktopMediaId",
  "mobileMediaId",
  "hubMediaId",
  "coverMediaId"
]);
const itemFields = new Map([
  ["cards_grid", ["mediaId", "imageMediaId", "iconMediaId"]],
  ["accents", ["iconMediaId"]],
  ["badges", ["iconMediaId"]],
  ["bullets", ["iconMediaId"]],
  ["benefits", ["iconMediaId"]],
  ["steps", ["mediaId"]],
  ["logos", ["mediaId"]],
  ["evidenceLogos", ["mediaId"]],
  ["featureHighlights", ["mediaId"]],
  ["integrations", ["mediaId"]],
  ["mediaItems", ["mediaId"]],
  ["testimonials", ["mediaId"]]
]);

const itemId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-zA-Z0-9_.:-]{1,200}$/.test(value);
const mediaId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-zA-Z0-9_-]{1,128}$/.test(value);

function isImagePath(path: unknown): path is string[] {
  if (!Array.isArray(path)) return false;
  const [root, id, field, slideId, slideField] = path;
  if (path.length === 1) return configFields.has(root);
  if (path.length === 2) return root === "featureDetail" && id === "mediaId";
  if (!itemId(id)) return false;
  if (path.length === 3) return itemFields.get(root)?.includes(field) === true;
  return (
    path.length === 5 &&
    root === "solutions" &&
    field === "slides" &&
    itemId(slideId) &&
    slideField === "mediaId"
  );
}

function isRecord(input: unknown): input is Record<string, unknown> {
  return !!input && typeof input === "object" && !Array.isArray(input);
}

export function isLocalizedImages(input: unknown): input is LocalizedImage[] {
  if (!Array.isArray(input) || input.length > 256) return false;
  const seen = new Set<string>();
  return input.every((entry) => {
    if (!isRecord(entry) || !isImagePath(entry.path)) return false;
    const key = entry.path.join("/");
    if (seen.has(key)) return false;
    seen.add(key);
    return Object.entries(entry).every(
      ([field, value]) =>
        field === "path" || ((field === "mediaIdAr" || field === "mediaIdEn") && mediaId(value))
    );
  });
}

export function localizedImageSource(
  config: Record<string, unknown>,
  content: Record<string, unknown>,
  path: readonly string[]
) {
  const [root, id, field, slideId] = path;
  if (!root) return;
  if (path.length === 1) return config[root];
  if (root === "featureDetail")
    return isRecord(config.featureDetail) ? config.featureDetail.mediaId : undefined;
  const items = content[root];
  if (!Array.isArray(items) || !field) return null;
  const item = items.find((row) => isRecord(row) && row.id === id);
  if (!isRecord(item)) return null;
  if (path.length === 3) return item[field];
  if (!Array.isArray(item.slides)) return null;
  const slide = item.slides.find((row) => isRecord(row) && row.id === slideId);
  return isRecord(slide) ? slide.mediaId : null;
}

export function resolveLocalizedImages<T extends Record<string, unknown>>(
  config: T,
  content: T,
  language: "ar" | "en"
): { config: T; content: T } {
  if (!isLocalizedImages(config.localizedImages) || !config.localizedImages.length)
    return { config, content };
  const { localizedImages, ...settings } = config;
  const overrides = new Map<string, string>();
  const collections = new Set<string>();
  for (const entry of localizedImages) {
    const image = language === "ar" ? entry.mediaIdAr : entry.mediaIdEn;
    const root = entry.path[0];
    if (!image || !root) continue;
    if (entry.path.length === 1) {
      Object.assign(settings, { [root]: image });
    } else if (root === "featureDetail") {
      const detail = isRecord(settings.featureDetail) ? settings.featureDetail : {};
      Object.assign(settings, { featureDetail: { ...detail, mediaId: image } });
    } else {
      collections.add(root);
      overrides.set(entry.path.join("/"), image);
    }
  }

  function localizeRows(rows: unknown[], root: string, prefix: string): unknown[] {
    return rows.map((row) => {
      if (!isRecord(row) || !itemId(row.id)) return row;
      const key = prefix + "/" + row.id + "/";
      if (root === "solutions" && Array.isArray(row.slides)) {
        return { ...row, slides: localizeRows(row.slides, "slides", key + "slides") };
      }
      let result = row;
      for (const field of itemFields.get(root) ?? ["mediaId"]) {
        const image = overrides.get(key + field);
        if (image) result = { ...result, [field]: image };
      }
      return result;
    });
  }

  const localized = { ...content };
  for (const root of collections) {
    const rows = content[root];
    if (Array.isArray(rows)) Object.assign(localized, { [root]: localizeRows(rows, root, root) });
  }
  return { config: settings as T, content: localized };
}
