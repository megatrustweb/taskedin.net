import type { DeletionSubjectDto } from "./deletion.dto.js";
import {
  pageEntry,
  type Actor,
  type Destination,
  type ReferenceSubject,
  type Tx
} from "./deletion-subject.js";
import { referenceMatcher } from "./reference-matcher.js";

import { scanRecords } from "./deletion-records.js";

export async function deletionDestinations(
  tx: Tx,
  request: DeletionSubjectDto,
  subject: ReferenceSubject,
  actor: Pick<Actor, "permissions">
) {
  const settings = await tx.siteSettings.findUnique({
    where: { singletonKey: "site" },
    select: { id: true, siteUrl: true, defaultLanguage: true, settingsJson: true }
  });
  const redirects = await tx.publicRedirect.findMany({
    select: { id: true, targetPath: true, sourcePath: true, aliasPageId: true },
    orderBy: { id: "asc" }
  });
  const presentations = subject.features.length
    ? await tx.featureCardPresentation.findMany({
        where: { featureId: { in: subject.features.map((f) => f.id) } },
        select: { id: true },
        orderBy: { id: "asc" }
      })
    : [];
  const matches = referenceMatcher(
    request,
    subject,
    redirects,
    settings,
    presentations.map((p) => p.id)
  );
  const pages = new Map(subject.allPages.map((page) => [page.id, page]));
  const entries = new Map<string, Destination>();
  const memberPosts = new Set(subject.posts.map((post) => post.id));
  const cascade = new Map<string, Destination>();
  const visit = (dest: Destination, permission: string, ...data: unknown[]) => {
    const result = matches(...data);
    if (!result.taxonomy && !result.item) return;
    const entry = actor.permissions.includes(permission)
      ? dest
      : { id: dest.id, kind: dest.kind, titleAr: "وجهة محمية", titleEn: "Restricted destination" };
    const key = dest.kind + ":" + dest.id;
    const own =
      (dest.pageId && subject.pageIds.has(dest.pageId)) ||
      (dest.kind === "blog" && memberPosts.has(dest.id));
    // Explicit taxonomy links cannot be dropped by changing a relational assignment.
    if (result.taxonomy || (!own && result.item && subject.owner)) entries.set(key, entry);
    if (!own && result.item && !subject.owner) cascade.set(key, entry);
  };
  const visitPage = (id: string, ...fields: unknown[]) => {
    const page = pages.get(id)!;
    visit(pageEntry(page), "pages.read", ...fields);
  };

  if (settings)
    visit(
      { kind: "settings", id: settings.id, titleAr: "إعدادات الموقع", titleEn: "Site settings" },
      "settings.read",
      settings.settingsJson
    );
  for (const row of redirects) {
    if (row.aliasPageId && subject.pageIds.has(row.aliasPageId)) continue;
    visit(
      { kind: "redirect", id: row.id, titleAr: row.sourcePath, titleEn: row.sourcePath },
      "settings.read",
      row.targetPath
    );
  }
  const branding = await tx.brandingSettings.findUnique({
    where: { singletonKey: "brand" },
    select: {
      id: true,
      headerConfig: true,
      brandShortDescriptionAr: true,
      brandShortDescriptionEn: true,
      contactDisplayValues: true,
      footerDescriptionAr: true,
      footerDescriptionEn: true
    }
  });
  if (branding)
    visit(
      { kind: "settings", id: branding.id, titleAr: "إعدادات الهوية", titleEn: "Branding" },
      "branding.read",
      branding
    );
  await scanRecords(tx, subject, visit, visitPage);
  return { blockers: [...entries.values()], cascadeBlockers: [...cascade.values()] };
}
