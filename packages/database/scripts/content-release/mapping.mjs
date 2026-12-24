/** Remap server-owned relationships without copying any local operational records. */
import { check } from "./contract.mjs";
import { rebaseCanonicals } from "./source.mjs";

function byKey(oldRows, newRows, key = (r) => r.key) {
  const current = new Map();
  for (const row of newRows) {
    check(!current.has(key(row)), "ambiguous-key");
    current.set(key(row), row.id);
  }
  return new Map(oldRows.map((r) => [r.id, current.get(key(r))]));
}
const mapped = (index, id, reason) => {
  if (!id) return null;
  const result = index.get(id);
  check(result, reason);
  return result;
};

function pageKeys(pages) {
  const byId = new Map(pages.map((p) => [p.id, p]));
  return (page) => {
    const chain = [page.slugEn];
    for (let p = page; p.parentId; ) {
      p = byId.get(p.parentId);
      check(p && chain.length <= pages.length, "invalid-page-tree");
      chain.unshift(p.slugEn);
    }
    return page.purpose + ":" + chain.join("/");
  };
}

function pagesIndex(old, tables) {
  const oldKey = pageKeys(old.Page),
    newKey = pageKeys(tables.Page);
  const current = new Map(tables.Page.map((p) => [newKey(p), p.id]));
  check(current.size === tables.Page.length, "ambiguous-page");
  return new Map(old.Page.map((p) => [p.id, current.get(oldKey(p))]));
}

function rewrite(value, index) {
  if (Array.isArray(value)) return value.map((x) => rewrite(x, index));
  if (value && typeof value === "object")
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rewrite(v, index)]));
  if (typeof value === "string" && index.has(value))
    return mapped(index, value, "policy-reference-unavailable");
  return value;
}

function keepPublishedPolicies(old, tables, pages) {
  const retained = [];
  const remap = new Map(pages);
  for (const name of [
    "BlockDefinition",
    "WidgetDefinition",
    "Template",
    "ExternalLink",
    "MediaFile",
    "RequestType",
    "PricingPlan"
  ]) {
    const index = byKey(
      old[name],
      tables[name],
      name === "MediaFile" ? (r) => r.storageKey : undefined
    );
    for (const [k, v] of index) remap.set(k, v);
  }
  const fromTemplate = byKey(old.Template, tables.Template);
  for (const section of old.TemplateSection) {
    const into = tables.TemplateSection.find(
      (x) =>
        x.templateId === fromTemplate.get(section.templateId) &&
        x.ordering === section.ordering &&
        x.blockDefinitionId === remap.get(section.blockDefinitionId)
    );
    remap.set(section.id, into?.id);
  }
  for (const page of old.Page.filter((p) => p.purpose === "POLICY" && p.status === "PUBLISHED")) {
    const key = mapped(pages, page.id, "unmatched-published-policy");
    const index = tables.Page.findIndex((p) => p.id === key);
    check(index !== -1, "missing-policy");
    const replacement = rewrite({ ...page, createdById: null, updatedById: null }, remap);
    tables.Page[index] = replacement;
    tables.PageWidget = tables.PageWidget.filter((w) => w.pageId !== key);
    for (const row of old.PageWidget.filter((w) => w.pageId === page.id)) {
      const sectionId = remap.get(row.sourceTemplateSectionId) ?? null;
      const item = rewrite(
        { ...row, sourceTemplateSectionId: null, createdById: null, updatedById: null },
        remap
      );
      tables.PageWidget.push({ ...item, sourceTemplateSectionId: sectionId });
    }
    retained.push(page.slugEn);
  }
  return retained.sort();
}

function retainQr(metric, old, tables, pages) {
  const source = old.PageWidget.find((r) => r.id === metric.pageWidgetId);
  check(source, "orphaned-metric");
  const page = mapped(pages, source.pageId, "missing-metric-page");
  const blocks = byKey(old.BlockDefinition, tables.BlockDefinition);
  const related = tables.PageWidget.filter(
    (r) => r.pageId === page && r.blockDefinitionId === blocks.get(source.blockDefinitionId)
  );
  check(related.length === 1, "ambiguous-metric-widget");
  return { ...metric, pageWidgetId: related[0].id };
}

function accessIds(old, tables) {
  for (const [name, field] of [
    ["Role", "roleId"],
    ["Permission", "permissionId"]
  ]) {
    const reverse = byKey(tables[name], old[name]);
    for (const row of tables[name]) {
      const prior = old[name].find((r) => r.id === row.id);
      check(!prior || prior.key === row.key, "conflicting-access-identity");
      row.id = reverse.get(row.id) ?? row.id;
    }
    for (const row of tables.RolePermission) row[field] = reverse.get(row[field]) ?? row[field];
  }
}

function origin(input, reason) {
  let url;
  try {
    url = new URL(input);
  } catch {
    check(false, reason);
  }
  check(
    url.protocol === "https:" &&
      url.href === url.origin + "/" &&
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname),
    reason
  );
  return url.origin;
}

export function settings(profile, env, prior) {
  const siteUrl = origin(env.PUBLIC_SITE_URL || prior?.siteUrl, "invalid-public-site");
  const adminUrl = origin(env.ADMIN_SITE_URL || prior?.adminUrl, "invalid-admin-site");
  check(siteUrl !== adminUrl, "identical-origins");
  if (profile === "production")
    check(!/staging|sslip\.io|\.test\b/iu.test(siteUrl + " " + adminUrl), "test-domain");
  return {
    siteUrl,
    adminUrl,
    apiUrl: siteUrl + "/api/v1",
    ga4MeasurementId: prior?.ga4MeasurementId ?? null,
    gtmContainerId: prior?.gtmContainerId ?? null
  };
}

export function project(pkg, state, env) {
  const old = state.tables;
  const tables = structuredClone(pkg.tables);
  const pages = pagesIndex(old, tables);
  const retained = pkg.profile === "production" ? keepPublishedPolicies(old, tables, pages) : [];
  Object.assign(tables.SiteSettings[0], settings(pkg.profile, env, old.SiteSettings[0]));
  rebaseCanonicals(tables, tables.SiteSettings[0].siteUrl);
  for (const row of tables.MediaFile) {
    row.storageProvider = pkg.profile === "production" ? "S3" : "LOCAL_PLACEHOLDER";
    row.bucket = pkg.profile === "production" ? env.S3_BUCKET : null;
    row.publicUrl = "/uploads/" + row.storageKey;
  }
  const requests = byKey(old.RequestType, tables.RequestType);
  const plans = byKey(old.PricingPlan, tables.PricingPlan);
  const campaigns = byKey(old.PopupCampaign, tables.PopupCampaign, (r) =>
    JSON.stringify([r.kind, r.nameAr, r.nameEn])
  );
  const submissions = state.submissions.map((r) => ({
    ...r,
    requestTypeId: mapped(requests, r.requestTypeId, "missing-request-type"),
    pricingPlanId: mapped(plans, r.pricingPlanId, "missing-pricing-plan")
  }));
  const leads = state.leads.map((r) => ({
    ...r,
    pageId: mapped(pages, r.pageId, "missing-lead-page"),
    popupCampaignId: mapped(campaigns, r.popupCampaignId, "missing-lead-campaign")
  }));
  const metrics = state.metrics.map((r) => retainQr(r, old, tables, pages));
  accessIds(old, tables);
  // A stale browser must not be able to save its old version over the release.
  for (const [key, rows] of Object.entries(tables)) {
    const previous = new Map(old[key].map((r) => [r.id ?? r.kind, r.version]));
    for (const r of rows)
      if (r.version !== undefined)
        r.version = Math.max(previous.get(r.id ?? r.kind) ?? 0, r.version) + 1;
  }
  return { tables, metrics, submissions, leads, retained };
}
