import { describe, expect, it, vi } from "vitest";

import { createPageBuilderApi, type PageBuilderTransport } from "./api";

function transport() {
  const client: PageBuilderTransport = {
    delete: vi.fn().mockResolvedValue({}),
    get: vi.fn().mockResolvedValue({}),
    patch: vi.fn().mockResolvedValue({}),
    post: vi.fn().mockResolvedValue({})
  };
  return { api: createPageBuilderApi(client), client };
}

describe("PageBuilderApi", () => {
  it("uses the canonical Blocks endpoints without legacy widget paths", async () => {
    const { api, client } = transport();
    const defaults = {
      contentAr: { title: "العنوان" },
      contentEn: { title: "Title" },
      config: { background: "none" },
      expectedVersion: 2
    };

    await api.listBlocks("?search=hero&page=1&pageSize=20");
    await api.listBlocks("?includePreview=true&search=hero&page=1&pageSize=20");
    await api.block("block-1");
    await api.updateBlockDefaults("block-1", defaults);
    await api.blockUsage("block-1", "pages", 1, 10);
    await api.blockUsage("block-1", "templates", 2, 20);

    expect(client.get).toHaveBeenNthCalledWith(1, "/cms/blocks?search=hero&page=1&pageSize=20");
    expect(client.get).toHaveBeenNthCalledWith(
      2,
      "/cms/blocks?includePreview=true&search=hero&page=1&pageSize=20"
    );
    expect(client.get).toHaveBeenNthCalledWith(3, "/cms/blocks/block-1");
    expect(client.get).toHaveBeenNthCalledWith(
      4,
      "/cms/blocks/block-1/usage/pages?page=1&pageSize=10"
    );
    expect(client.get).toHaveBeenNthCalledWith(
      5,
      "/cms/blocks/block-1/usage/templates?page=2&pageSize=20"
    );
    expect(client.patch).toHaveBeenCalledWith("/cms/blocks/block-1", defaults);
    expect(JSON.stringify([client.get, client.patch])).not.toContain("/cms/widgets");
  });

  it("uses versioned status transitions for Blocks and reviewed deletion for Pages", async () => {
    const { api, client } = transport();
    const target = { id: "page-1", kind: "page" as const };
    await api.setBlockStatus("b", { expectedVersion: 4, status: "ARCHIVED" });
    await api.previewDeletion(target);
    const input = { ...target, mode: "delete" as const, token: "review" };
    await api.confirmDeletion(input);
    expect(client.patch).toHaveBeenCalledWith("/cms/blocks/b/status", {
      expectedVersion: 4,
      status: "ARCHIVED"
    });
    expect(client.post).toHaveBeenNthCalledWith(1, "/cms/deletions/preview", target);
    expect(client.post).toHaveBeenNthCalledWith(2, "/cms/deletions/confirm", input);
    expect(api).not.toHaveProperty("deleteBlock");
    expect(client.delete).not.toHaveBeenCalled();
  });
  it("covers the complete Template lifecycle and dependency checks", async () => {
    const { api, client } = transport();
    const create = {
      key: "campaign",
      nameAr: "حملة",
      nameEn: "Campaign",
      purpose: "STANDARD" as const
    };
    const update = { nameEn: "Campaign page", expectedVersion: 2 };
    const duplicate = { ...create, key: "campaign_copy", expectedVersion: 3 };

    await api.listTemplates("?status=ACTIVE&page=1&pageSize=20");
    await api.template("template-1");
    await api.createTemplate(create);
    await api.updateTemplate("template-1", update);
    await api.duplicateTemplate("template-1", duplicate);
    await api.setTemplateStatus("template-1", { status: "ARCHIVED", expectedVersion: 4 });
    await api.templateDependencies("template-1");
    expect(api).not.toHaveProperty("deleteTemplate");

    expect(client.get).toHaveBeenNthCalledWith(
      1,
      "/cms/templates?status=ACTIVE&page=1&pageSize=20"
    );
    expect(client.get).toHaveBeenNthCalledWith(2, "/cms/templates/template-1");
    expect(client.get).toHaveBeenNthCalledWith(3, "/cms/templates/template-1/dependencies");
    expect(client.post).toHaveBeenNthCalledWith(1, "/cms/templates", create);
    expect(client.post).toHaveBeenNthCalledWith(
      2,
      "/cms/templates/template-1/duplicate",
      duplicate
    );
    expect(client.patch).toHaveBeenNthCalledWith(1, "/cms/templates/template-1", update);
    expect(client.patch).toHaveBeenNthCalledWith(2, "/cms/templates/template-1/status", {
      status: "ARCHIVED",
      expectedVersion: 4
    });
    expect(client.delete).not.toHaveBeenCalled();
  });

  it("uses section endpoints for Template composition mutations", async () => {
    const { api, client } = transport();
    const versions = { expectedOwnerVersion: 3, expectedSectionVersion: 2 };

    await api.addTemplateSection("template-1", {
      blockDefinitionId: "block-1",
      expectedOwnerVersion: 1
    });
    await api.updateTemplateSection("template-1", "section-1", {
      contentAr: {},
      contentEn: {},
      expectedOwnerVersion: 2,
      expectedVersion: 1
    });
    await api.duplicateTemplateSection("template-1", "section-1", versions);
    await api.setTemplateSectionVisibility("template-1", "section-1", {
      ...versions,
      visible: false
    });
    await api.reorderTemplateSections("template-1", {
      sections: [{ id: "section-1", ordering: 0 }],
      expectedOwnerVersion: 4
    });
    await api.deleteTemplateSection("template-1", "section-1", versions);

    expect(client.post).toHaveBeenNthCalledWith(1, "/cms/templates/template-1/sections", {
      blockDefinitionId: "block-1",
      expectedOwnerVersion: 1
    });
    expect(client.patch).toHaveBeenCalledWith(
      "/cms/templates/template-1/sections/section-1",
      expect.objectContaining({ expectedVersion: 1 })
    );
    expect(client.post).toHaveBeenNthCalledWith(
      2,
      "/cms/templates/template-1/sections/section-1/duplicate",
      versions
    );
    expect(client.patch).toHaveBeenCalledWith(
      "/cms/templates/template-1/sections/section-1/visibility",
      expect.objectContaining({ visible: false })
    );
    expect(client.patch).toHaveBeenCalledWith(
      "/cms/templates/template-1/sections/reorder",
      expect.objectContaining({ expectedOwnerVersion: 4 })
    );
    expect(client.delete).toHaveBeenCalledWith(
      "/cms/templates/template-1/sections/section-1?expectedOwnerVersion=3&expectedSectionVersion=2"
    );
  });

  it("uses section endpoints for Page composition and Template application", async () => {
    const { api, client } = transport();
    const versions = { expectedOwnerVersion: 7, expectedSectionVersion: 2 };

    await api.applyPageTemplate("page-1", {
      templateId: "template-1",
      mode: "REPLACE",
      expectedOwnerVersion: 5
    });
    await api.addPageSection("page-1", {
      blockDefinitionId: "block-1",
      expectedOwnerVersion: 6
    });
    await api.updatePageSection("page-1", "section-1", {
      contentAr: {},
      contentEn: {},
      expectedOwnerVersion: 7,
      expectedVersion: 1
    });
    await api.duplicatePageSection("page-1", "section-1", versions);
    await api.setPageSectionVisibility("page-1", "section-1", {
      ...versions,
      visible: true
    });
    await api.reorderPageSections("page-1", {
      sections: [{ id: "section-1", ordering: 0 }],
      expectedOwnerVersion: 8
    });
    await api.deletePageSection("page-1", "section-1", versions);

    expect(client.post).toHaveBeenNthCalledWith(1, "/cms/pages/page-1/apply-template", {
      templateId: "template-1",
      mode: "REPLACE",
      expectedOwnerVersion: 5
    });
    expect(client.post).toHaveBeenNthCalledWith(2, "/cms/pages/page-1/sections", {
      blockDefinitionId: "block-1",
      expectedOwnerVersion: 6
    });
    expect(client.patch).toHaveBeenCalledWith(
      "/cms/pages/page-1/sections/section-1",
      expect.objectContaining({ expectedVersion: 1 })
    );
    expect(client.post).toHaveBeenNthCalledWith(
      3,
      "/cms/pages/page-1/sections/section-1/duplicate",
      versions
    );
    expect(client.patch).toHaveBeenCalledWith(
      "/cms/pages/page-1/sections/section-1/visibility",
      expect.objectContaining({ visible: true })
    );
    expect(client.patch).toHaveBeenCalledWith(
      "/cms/pages/page-1/sections/reorder",
      expect.objectContaining({ expectedOwnerVersion: 8 })
    );
    expect(client.delete).toHaveBeenCalledWith(
      "/cms/pages/page-1/sections/section-1?expectedOwnerVersion=7&expectedSectionVersion=2"
    );

    const requestedPaths = [
      ...vi.mocked(client.post).mock.calls,
      ...vi.mocked(client.patch).mock.calls,
      ...vi.mocked(client.delete).mock.calls
    ].map(([path]) => path);
    expect(requestedPaths.some((path) => path.includes("/widgets"))).toBe(false);
  });
});
