import { completeEditorialDefaults } from "./editorial-defaults.mjs";
/** Produce a portable authored snapshot. Credentials and operating tables never enter this projection. */
import { check, checkShape, release } from "./contract.mjs";
import { schema, snapshot, transaction } from "./database.mjs";

const fixtures = new Set(["test", "test-block", "test2", "test-feature-1"]);
const localOrigin = /^https?:\/\/(?:localhost|127\.0\.0\.1|192\.168\.\d+\.\d+)(?::\d+)?(?=\/|$)/iu;
const canonicalPrefix = "cms-origin:";

function removeFixtures(data) {
  const pages = new Set(data.Page.filter((row) => fixtures.has(row.slugEn)).map((row) => row.id));
  const templates = new Set(
    data.Template.filter((row) => row.key === "test_new").map((row) => row.id)
  );
  const features = new Set(
    data.Feature.filter((row) => pages.has(row.pageId)).map((row) => row.id)
  );
  const sections = new Set(
    data.TemplateSection.filter((row) => templates.has(row.templateId)).map((row) => row.id)
  );
  data.Page = data.Page.filter((r) => !pages.has(r.id));
  data.Template = data.Template.filter((r) => !templates.has(r.id));
  data.TemplateSection = data.TemplateSection.filter((r) => !sections.has(r.id));
  data.FeatureCardPresentation = data.FeatureCardPresentation.filter(
    (r) => !features.has(r.featureId)
  );
  data.Feature = data.Feature.filter((r) => !features.has(r.id));
  data.PublicRedirect = data.PublicRedirect.filter((r) => !pages.has(r.aliasPageId));
  data.PopupCampaignTargetPage = data.PopupCampaignTargetPage.filter((r) => !pages.has(r.pageId));
  data.PageWidget = data.PageWidget.filter((r) => !pages.has(r.pageId));
  const clean = JSON.stringify(data);
  for (const id of [...pages, ...templates, ...features, ...sections]) {
    check(!clean.includes(id), "fixture-still-referenced");
  }
}

export function portable(input, profile) {
  const data = structuredClone(input);
  if (profile === "production") removeFixtures(data);
  for (const rows of Object.values(data)) {
    for (const row of rows) {
      for (const field of ["createdById", "updatedById", "uploadedById"]) {
        if (Object.hasOwn(row, field)) row[field] = null;
      }
      for (const field of ["canonicalUrlAr", "canonicalUrlEn"]) {
        if (row[field] && localOrigin.test(row[field]))
          row[field] = row[field].replace(localOrigin, canonicalPrefix);
      }
    }
  }
  for (const m of data.MediaFile) {
    check(!m.deletedAt && m.fileSize > 0 && m.storageProvider === "S3", "source-media-unavailable");
    m.publicUrl = null;
    m.bucket = null;
    if (m.metadata) {
      delete m.metadata.storageNote;
      delete m.metadata.localPlaceholder;
      delete m.metadata.approvalNote;
    }
  }
  for (const s of data.SiteSettings) {
    for (const key of ["siteUrl", "adminUrl", "apiUrl", "ga4MeasurementId", "gtmContainerId"])
      s[key] = null;
    if (s.settingsJson) {
      delete s.settingsJson.note;
      delete s.settingsJson.localPlaceholder;
    }
  }
  completeEditorialDefaults(data);
  return data;
}

export function inspectPackage(pkg, profile, definition) {
  check(
    pkg.release === release && pkg.profile === profile && pkg.schema === definition.version,
    "schema-or-profile-mismatch"
  );
  checkShape(pkg.tables, definition.fields);
  check(
    pkg.tables.SiteSettings.every(
      (s) => !s.siteUrl && !s.adminUrl && !s.apiUrl && !s.ga4MeasurementId && !s.gtmContainerId
    ),
    "source-runtime-identifiers"
  );
  if (profile === "production") {
    check(
      !pkg.tables.Page.some((p) => fixtures.has(p.slugEn)) &&
        !pkg.tables.Template.some((t) => t.key === "test_new"),
      "fixture-in-production"
    );
  }
  const encoded = JSON.stringify(pkg.tables);
  check(
    !/https?:\/\/(?:localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|\[::1\])(?=[:/"?])/iu.test(encoded),
    "local-link"
  );
  check(
    !/"(?:__proto__|prototype|constructor|password(?:Hash)?|accessToken|refreshToken|authorization|secret(?:AccessKey)?|apiKey|privateKey|tokenDigest|sessionId|staffUserId|cookie|sealed)"\s*:/iu.test(
      encoded
    ),
    "forbidden-key"
  );
  check(
    !/(?:-----BEGIN [A-Z ]*PRIVATE KEY-----|postgres(?:ql)?:\/\/|https?:\/\/[^/"\s]+:[^/"\s]+@)/iu.test(
      encoded
    ),
    "forbidden-secret"
  );
}

export function readSource(db) {
  return transaction(db, false, async (tx) => {
    check((await tx.editorialDraft.count()) === 0, "save-or-discard-local-editorial-drafts-first");
    const definition = await schema(tx);
    return { definition, tables: await snapshot(tx) };
  });
}

export function rebaseCanonicals(tables, siteUrl) {
  for (const row of [...tables.Page, ...tables.BlogPost]) {
    for (const key of ["canonicalUrlAr", "canonicalUrlEn"]) {
      const value = row[key];
      if (value?.startsWith(canonicalPrefix)) {
        const url = new URL(value.slice(canonicalPrefix.length), siteUrl);
        check(url.origin === siteUrl, "foreign-canonical");
        row[key] = url.href;
      }
    }
  }
}
