import type { CustomCodeWrite } from "@taskedin/shared-types-validation";
import type { APIRequestContext, APIResponse } from "@playwright/test";
import { PrismaClient } from "../../../packages/database/generated/prisma-client/index.js";

const apiBaseUrl = `http://localhost:${Number(process.env.PLAYWRIGHT_BACKEND_PORT ?? 4100)}/api/v1`;
const customCodeBlockKey = "global.custom_code.sandboxed";

interface BlockRecord {
  id: string;
  key: string;
  nameEn: string;
  status: "ACTIVE" | "ARCHIVED" | "DRAFT";
}

interface TemplateRecord {
  id: string;
  key: string;
  nameEn: string;
  revision: number;
  status: "ACTIVE" | "ARCHIVED" | "DRAFT";
  version: number;
}

export interface CustomCodeSectionRecord extends CustomCodeWrite {
  id: string;
  ordering: number;
  status: "ACTIVE" | "ARCHIVED" | "DRAFT";
  version: number;
  renderer?: { key: string };
}

export interface CustomCodePageRecord {
  id: string;
  slugAr: string;
  slugEn: string;
  status: "ARCHIVED" | "DRAFT" | "PUBLISHED";
  titleAr: string;
  titleEn: string;
  version: number;
  sections: CustomCodeSectionRecord[];
}

export interface CustomCodeFixture {
  api: <Value>(method: string, path: string, body?: unknown) => Promise<Value>;
  block: BlockRecord;
  cleanup: () => Promise<void>;
  defaultLanguage: "ar" | "en";
  namespace: string;
  page: CustomCodePageRecord;
  path: Record<"ar" | "en", string>;
  publish: () => Promise<CustomCodePageRecord>;
  refresh: () => Promise<CustomCodePageRecord>;
  section: CustomCodeSectionRecord;
  setVisible: (visible: boolean) => Promise<CustomCodeSectionRecord>;
  source: CustomCodeWrite;
  template: TemplateRecord;
  unpublish: () => Promise<CustomCodePageRecord>;
  updateSection: (source: CustomCodeWrite) => Promise<CustomCodeSectionRecord>;
}

export async function createCustomCodeFixture(
  request: APIRequestContext,
  label: string
): Promise<CustomCodeFixture> {
  await authenticate(request);
  const namespace = `e2e-custom-code-${slugPart(label)}`;
  await deleteStaleNamespace(namespace);
  const marker = `${namespace}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const source = customCodeSource(marker);
  const [blocks, settings] = await Promise.all([
    cmsApi<{ items: BlockRecord[] }>(
      request,
      "GET",
      `/cms/blocks?search=${encodeURIComponent(customCodeBlockKey)}&status=ACTIVE&page=1&pageSize=100`
    ),
    cmsApi<{ defaultLanguage: "AR" | "EN" }>(request, "GET", "/settings/site")
  ]);
  const block = blocks.items.find((candidate) => candidate.key === customCodeBlockKey);
  if (!block) throw new Error("Custom Code E2E requires the active global custom-code Block.");

  let template = await cmsApi<TemplateRecord>(request, "POST", "/cms/templates", {
    descriptionAr: `قالب اختبار ${marker}`,
    descriptionEn: `Isolated E2E template ${marker}`,
    key: marker,
    nameAr: `قالب كود مخصص ${marker}`,
    nameEn: `Custom Code E2E ${marker}`,
    purpose: "STANDARD"
  });
  const added = await cmsApi<{
    ownerRevision: number;
    ownerVersion: number;
    section: CustomCodeSectionRecord;
  }>(request, "POST", `/cms/templates/${template.id}/sections`, {
    blockDefinitionId: block.id,
    expectedOwnerVersion: template.version
  });
  const updated = await cmsApi<{
    ownerRevision: number;
    ownerVersion: number;
    section: CustomCodeSectionRecord;
  }>(request, "PATCH", `/cms/templates/${template.id}/sections/${added.section.id}`, {
    ...source,
    expectedOwnerVersion: added.ownerVersion,
    expectedVersion: added.section.version
  });
  template = await cmsApi<TemplateRecord>(
    request,
    "PATCH",
    `/cms/templates/${template.id}/status`,
    { expectedVersion: updated.ownerVersion, status: "ACTIVE" }
  );
  let page = await cmsApi<CustomCodePageRecord>(request, "POST", "/cms/pages", {
    indexable: false,
    slugAr: marker,
    slugEn: marker,
    templateId: template.id,
    titleAr: `صفحة كود مخصص ${marker}`,
    titleEn: `Custom Code Page ${marker}`
  });
  const section = requireCustomSection(page);
  const defaultLanguage = settings.defaultLanguage.toLowerCase() as "ar" | "en";

  const fixture: CustomCodeFixture = {
    api: (method, path, body) => cmsApi(request, method, path, body),
    block,
    defaultLanguage,
    namespace,
    page,
    path: {
      ar: defaultLanguage === "ar" ? `/${marker}` : `/ar/${marker}`,
      en: defaultLanguage === "en" ? `/${marker}` : `/en/${marker}`
    },
    section,
    source,
    template,
    refresh: async () => {
      page = await cmsApi<CustomCodePageRecord>(request, "GET", `/cms/pages/${page.id}`);
      fixture.page = page;
      fixture.section = requireCustomSection(page);
      return page;
    },
    setVisible: async (visible) => {
      await fixture.refresh();
      const result = await cmsApi<{
        page: { version: number };
        section: CustomCodeSectionRecord;
      }>(request, "PATCH", `/cms/pages/${page.id}/sections/${fixture.section.id}/visibility`, {
        expectedOwnerVersion: page.version,
        expectedSectionVersion: fixture.section.version,
        visible
      });
      fixture.section = result.section;
      page = { ...page, version: result.page.version };
      fixture.page = page;
      return result.section;
    },
    updateSection: async (nextSource) => {
      await fixture.refresh();
      const result = await cmsApi<{ page: { version: number }; section: CustomCodeSectionRecord }>(
        request,
        "PATCH",
        `/cms/pages/${page.id}/sections/${fixture.section.id}`,
        {
          ...nextSource,
          expectedOwnerVersion: page.version,
          expectedVersion: fixture.section.version
        }
      );
      fixture.section = result.section;
      page = { ...page, version: result.page.version };
      fixture.page = page;
      fixture.source = nextSource;
      return result.section;
    },
    publish: async () => {
      await cmsApi(request, "POST", `/cms/pages/${page.id}/publish`);
      return fixture.refresh();
    },
    unpublish: async () => {
      await cmsApi(request, "POST", `/cms/pages/${page.id}/unpublish`);
      return fixture.refresh();
    },
    cleanup: async () => {
      await deleteExactFixture(page.id, template.id, namespace);
    }
  };
  return fixture;
}

export function customCodeSource(marker: string): CustomCodeWrite {
  return {
    contentAr: {
      version: 1,
      frameTitle: `محتوى مخصص ${marker}`,
      html: `<section class="e2e-custom-card" data-language="ar"><h2>مرحبًا من ${marker}</h2><p id="custom-copy">المحتوى العربي</p><button id="sandbox-check" type="button">فحص العزل</button><p id="js-marker">JavaScript stopped</p></section>`
    },
    contentEn: {
      version: 1,
      frameTitle: `Custom content ${marker}`,
      html: `<section class="e2e-custom-card" data-language="en"><h2>Hello from ${marker}</h2><p id="custom-copy">English custom content</p><button id="sandbox-check" type="button">Check isolation</button><p id="js-marker">JavaScript stopped</p></section>`
    },
    config: {
      version: 1,
      css: ".e2e-custom-card{background:rgb(232,245,243);border:2px solid rgb(84,160,151);border-radius:16px;color:rgb(31,48,45);padding:24px}.e2e-custom-card h2{margin:0 0 12px}",
      javascript:
        'document.documentElement.dataset.authorScript="running";document.getElementById("js-marker").textContent="JavaScript running";console.log("custom-code-e2e-ready");',
      javascriptEnabled: true,
      frame: {
        layout: "contained",
        minHeight: 160,
        fallbackHeight: 480,
        maxHeight: 1200
      }
    }
  };
}

export async function rawCmsRequest(
  request: APIRequestContext,
  method: string,
  path: string,
  body?: unknown
): Promise<APIResponse> {
  return request.fetch(`${apiBaseUrl}${path}`, {
    data: body,
    failOnStatusCode: false,
    method
  });
}

async function authenticate(request: APIRequestContext): Promise<void> {
  const email = process.env.SEED_SUPER_ADMIN_EMAIL;
  const password = process.env.SEED_SUPER_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error(
      "Custom Code E2E requires the local seeded Super Admin email and password environment variables."
    );
  }
  await cmsApi(request, "POST", "/auth/login", { email, password, rememberMe: false });
}

async function cmsApi<Value>(
  request: APIRequestContext,
  method: string,
  path: string,
  body?: unknown
): Promise<Value> {
  const response = await rawCmsRequest(request, method, path, body);
  if (!response.ok()) {
    throw new Error(`${method} ${path} failed (${response.status()}): ${await response.text()}`);
  }
  return (await response.json()) as Value;
}

function requireCustomSection(page: CustomCodePageRecord): CustomCodeSectionRecord {
  const section = page.sections.find((candidate) => candidate.renderer?.key === "custom_code");
  if (!section) throw new Error(`Page ${page.id} has no custom-code Section.`);
  return section;
}

async function deleteStaleNamespace(namespace: string): Promise<void> {
  const prisma = new PrismaClient();
  try {
    const pages = await prisma.page.findMany({
      where: { slugEn: { startsWith: `${namespace}-` } },
      select: { id: true }
    });
    if (pages.length) {
      await prisma.page.deleteMany({ where: { id: { in: pages.map(({ id }) => id) } } });
    }
    const templates = await prisma.template.findMany({
      where: { isSystem: false, key: { startsWith: `${namespace}-` } },
      select: { id: true }
    });
    if (templates.length) {
      await prisma.template.deleteMany({ where: { id: { in: templates.map(({ id }) => id) } } });
    }
  } finally {
    await prisma.$disconnect();
  }
}

async function deleteExactFixture(pageId: string, templateId: string, namespace: string) {
  const prisma = new PrismaClient();
  try {
    await prisma.page.deleteMany({
      where: { id: pageId, slugEn: { startsWith: `${namespace}-` } }
    });
    await prisma.template.deleteMany({
      where: { id: templateId, isSystem: false, key: { startsWith: `${namespace}-` } }
    });
  } finally {
    await prisma.$disconnect();
  }
}

function slugPart(value: string): string {
  const normalized = value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return normalized.slice(0, 48).replace(/-$/g, "");
}
