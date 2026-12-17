import { z } from "zod";
import {
  footerAuthoringContentSchema,
  publicHeaderConfigSchema,
  publicNavigationMetadataSchema
} from "@taskedin/shared-types-validation";
import { pagePathById } from "../../lib/i18n";
import type { PublicBootstrap, PublicNavigationItem } from "../../lib/types";

const id = z.string().min(1).max(128);
const text = z.string().max(2048);
const visibility = {
  id,
  ordering: z.number().int(),
  visibleInAr: z.boolean(),
  visibleInEn: z.boolean()
};
const item = z.strictObject({
  ...visibility,
  labelAr: text,
  labelEn: text,
  pageId: id.nullish(),
  externalLinkId: id.nullish(),
  url: text.nullish(),
  parentId: id.nullish(),
  metadata: publicNavigationMetadataSchema
});
const footer = z.strictObject({
  ...visibility,
  titleAr: text.nullish(),
  titleEn: text.nullish(),
  contentAr: footerAuthoringContentSchema,
  contentEn: footerAuthoringContentSchema
});
export const shellSchema = z
  .discriminatedUnion("kind", [
    z.strictObject({
      kind: z.literal("header"),
      header: publicHeaderConfigSchema.optional(),
      navigation: z.array(item).max(512)
    }),
    z.strictObject({ kind: z.literal("footer"), footer: z.array(footer).max(64) })
  ])
  .refine((draft) => {
    if (draft.kind === "footer")
      return new Set(draft.footer.map((row) => row.id)).size === draft.footer.length;
    const rows = new Map(draft.navigation.map((row) => [row.id, row]));
    return (
      rows.size === draft.navigation.length &&
      draft.navigation.every((row) => {
        let parent = row.parentId;
        for (let level = 0; parent; level++) {
          if (level >= 12 || !rows.has(parent)) return false;
          parent = rows.get(parent)?.parentId;
        }
        return true;
      })
    );
  });
export type ShellDraft = z.input<typeof shellSchema>;

export function projectShell(bootstrap: PublicBootstrap, draft: ShellDraft): PublicBootstrap {
  const data = shellSchema.parse(draft);
  if (data.kind === "footer") return { ...bootstrap, footer: data.footer };
  const features = new Map<string, PublicNavigationItem>();
  function index(rows: PublicNavigationItem[]) {
    for (const row of rows) {
      if (row.pageId && row.featureIconKey) features.set(row.pageId, row);
      index(row.children);
    }
  }
  index(bootstrap.navigation);
  const { navigation } = data;
  function tree(parentId: string | null, mega = false): PublicNavigationItem[] {
    return navigation
      .filter((row) => (row.parentId ?? null) === parentId)
      .map((row) => {
        const feature = mega && row.pageId ? features.get(row.pageId) : undefined;
        return {
          ...row,
          metadata: feature
            ? { ...row.metadata, iconMediaId: feature.metadata.iconMediaId }
            : row.metadata,
          featureIconKey: feature?.featureIconKey,
          urlAr: row.pageId
            ? pagePathById(row.pageId, bootstrap.routeCatalogue, "ar", bootstrap.defaultLanguage)
            : null,
          urlEn: row.pageId
            ? pagePathById(row.pageId, bootstrap.routeCatalogue, "en", bootstrap.defaultLanguage)
            : null,
          children: tree(row.id, row.metadata.presentation === "megaMenu")
        };
      });
  }
  return { ...bootstrap, header: data.header ?? bootstrap.header, navigation: tree(null) };
}
