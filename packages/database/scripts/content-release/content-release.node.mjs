import assert from "node:assert/strict";
import { test } from "node:test";
import { parseArgs } from "./contract.mjs";
import { objectList } from "./objects.mjs";
import { portable } from "./source.mjs";
import { settings, project } from "./mapping.mjs";

const target = {
  PUBLIC_SITE_URL: "https://web.example.org",
  ADMIN_SITE_URL: "https://staff.example.org",
  S3_BUCKET: "cms"
};
const fixture = () => ({
  Page: [
    {
      id: "page",
      purpose: "POLICY",
      status: "DRAFT",
      slugEn: "terms",
      canonicalUrlEn: "http://localhost:3000/en/terms"
    },
    { id: "fixture", purpose: "STANDARD", status: "DRAFT", slugEn: "test2" }
  ],
  PageWidget: [{ id: "x", pageId: "fixture" }],
  Template: [{ id: "test-template", key: "test_new" }],
  TemplateSection: [],
  Feature: [],
  FeatureCardPresentation: [],
  PublicRedirect: [],
  PopupCampaignTargetPage: [],
  MediaFile: [],
  SiteSettings: [
    { siteUrl: "http://localhost:3000", settingsJson: { note: "remove" }, createdById: "editor" }
  ],
  BrandingSettings: [],
  WidgetDefinition: [],
  BlockDefinition: [],
  Role: [],
  Permission: [],
  RolePermission: [],
  ExternalLink: [],
  RequestType: [],
  BlogPost: [],
  PricingPlan: [],
  PopupCampaign: []
});

test("production drops test relationships and actor IDs without changing the local source", () => {
  const source = fixture();
  const output = portable(source, "production");
  assert.equal(output.Page.length, 1);
  assert.equal(output.PageWidget.length, 0);
  assert.equal(output.Template.length, 0);
  assert.equal(output.SiteSettings[0].createdById, null);
  assert.equal(output.SiteSettings[0].siteUrl, null);
  assert.equal(output.Page[0].canonicalUrlEn, "cms-origin:/en/terms");
  assert.equal(source.Page.length, 2);
  assert.equal(portable(source, "staging").Page.length, 2);
});

test("published policies and role identities survive production replacement", () => {
  const source = portable(fixture(), "production");
  source.Role.push({ id: "new-id", key: "editor" });
  source.RolePermission.push({ roleId: "new-id", permissionId: "permission" });
  source.Permission.push({ id: "permission", key: "news.read" });
  const old = structuredClone(source);
  old.Page[0] = { ...old.Page[0], id: "old-id", status: "PUBLISHED", titleEn: "Published terms" };
  old.PageWidget.push({ id: "section", pageId: "old-id", contentEn: { text: "Keep" } });
  old.Role[0].id = "server-id";
  const out = project(
    { tables: source, profile: "production" },
    { tables: old, submissions: [], metrics: [], leads: [] },
    target
  );
  assert.equal(out.tables.Page[0].status, "PUBLISHED");
  assert.equal(out.tables.PageWidget[0].contentEn.text, "Keep");
  assert.equal(out.tables.PageWidget[0].pageId, out.tables.Page[0].id);
  assert.equal(out.tables.RolePermission[0].roleId, "server-id");
  assert.equal(out.tables.SiteSettings[0].apiUrl, "https://web.example.org/api/v1");
});

test("operational records cannot lose an unresolved destination reference", () => {
  const tables = fixture();
  const state = { tables, submissions: [{ requestTypeId: "unmatched" }], leads: [], metrics: [] };
  assert.throws(
    () => project({ tables, profile: "staging" }, state, target),
    /missing-request-type/u
  );
});

test("a target must match the profile and a reviewed apply plan", () => {
  const env = {
    APP_ENV: "staging",
    NODE_ENV: "production",
    MEDIA_LOCAL_UPLOAD_DIR: "/data",
    DATABASE_URL: "postgresql://db/cms"
  };
  const hash = "a".repeat(64);
  assert.throws(() => parseArgs(["apply", "staging", "/private", hash], env), /invalid-command/u);
  assert.throws(
    () => parseArgs(["plan", "production", "/private", hash], env),
    /environment-mismatch/u
  );
  assert.throws(
    () => settings("production", { ...target, PUBLIC_SITE_URL: "http://localhost:3000" }),
    /invalid-public-site/u
  );
  assert.throws(
    () => settings("production", { ...target, PUBLIC_SITE_URL: "https://staging.example.org" }),
    /test-domain/u
  );
});

test("media checks cover variants, deduplicate and reject traversal", () => {
  const item = {
    storageKey: "media/hero.png",
    mimeType: "image/png",
    fileSize: 321,
    metadata: { variants: [{ url: "/uploads/media/hero.webp", mimeType: "image/webp" }] }
  };
  assert.equal(objectList([item, item]).length, 2);
  assert.throws(() => objectList([{ ...item, storageKey: "../hero.png" }]), /unsafe-storage-key/u);
  assert.throws(() => objectList([{ ...item, mimeType: "text/html" }]), /unknown-media-type/u);
});

test("editorial defaults preserve authored copy and keep policy drafts unpublished", () => {
  const source = fixture();
  const note = "Local development placeholder. TBD - to be provided by client.";
  source.WidgetDefinition.push({ key: "hero", nameAr: "Hero TBD" });
  source.Page.push(
    { id: "policy", purpose: "POLICY", slugEn: "delivery-policy", status: "DRAFT" },
    { id: "article", purpose: "BLOG_POST", slugEn: "new-blog", status: "DRAFT" }
  );
  source.PageWidget.push(
    {
      pageId: "policy",
      contentAr: { html: "<p>نص عربي</p>" },
      contentEn: { html: "<p>TBD</p>", missingDateLabel: "TBD" }
    },
    { pageId: "article", contentAr: { html: "<p>خبر</p>" }, contentEn: { html: note } }
  );
  source.BlogPost.push({ pageId: "article", contentAr: "<p>خبر</p>", contentEn: note });
  source.BrandingSettings.push({
    contactDisplayValues: { address: "TBD", whatsapp: "TBD", email: "contact@example.org" }
  });
  source.ExternalLink.push({ metadata: { note, origin: "editor" } });
  source.BlockDefinition.push({
    defaultContentAr: { cards_grid: [{ id: "ownership", value: "TBD" }] },
    defaultContentEn: { cards_grid: [{ id: "ownership", value: "Our team" }] }
  });
  const row = portable(source, "production");
  assert.equal(row.Page.find((p) => p.id === "policy").status, "DRAFT");
  assert.equal(row.WidgetDefinition[0].nameAr, "واجهة الصفحة");
  assert.equal(row.PageWidget[0].contentEn.missingDateLabel, "Under review");
  assert.equal(row.PageWidget[0].contentAr.html, "<p>نص عربي</p>");
  assert.equal(row.PageWidget[1].contentEn.html, row.BlogPost[0].contentEn);
  assert.equal(row.BlogPost[0].contentAr, "<p>خبر</p>");
  assert.deepEqual(row.BrandingSettings[0].contactDisplayValues, { email: "contact@example.org" });
  assert.deepEqual(row.ExternalLink[0].metadata, { origin: "editor" });
  assert.equal(row.BlockDefinition[0].defaultContentEn.cards_grid[0].value, "Our team");
  assert.doesNotMatch(JSON.stringify(row), /\bTBD\b/iu);
  assert.equal(source.BlogPost[0].contentEn, note);
});

test("unrecognized or ambiguous editorial replacements fail closed", () => {
  const source = fixture();
  source.Page[0].titleAr = "TBD";
  assert.throws(() => portable(source, "staging"), /unresolved-editorial-placeholder/u);
  source.BlogPost.push({ pageId: "page", contentEn: "Local development placeholder. TBD" });
  assert.throws(() => portable(source, "staging"), /article-body-needs-review/u);
});

test("operational identities and staff settings stay on the destination", () => {
  const source = fixture();
  const tables = portable(source, "production");
  const prior = structuredClone(tables);
  prior.SiteSettings[0].gtmContainerId = "target-tag";
  const state = {
    tables: prior,
    staff: [{ roleId: "target-role", settingsJson: { language: "ar" } }],
    submissions: [],
    leads: [],
    metrics: []
  };
  const snapshot = structuredClone(state);
  const output = project({ tables, profile: "production" }, state, target);
  assert.deepEqual(state, snapshot);
  assert.equal(output.tables.SiteSettings[0].gtmContainerId, "target-tag");
  assert.equal(output.tables.SiteSettings[0].adminUrl, target.ADMIN_SITE_URL);
  assert.equal(output.tables.Page[0].canonicalUrlEn, target.PUBLIC_SITE_URL + "/en/terms");
  assert.equal(output.tables.StaffUser, undefined);
});
