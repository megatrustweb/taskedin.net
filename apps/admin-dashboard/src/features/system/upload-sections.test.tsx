import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nContext } from "../../i18n/admin-i18n-provider";
import { createAdminTranslator } from "../../i18n/translator";
import { UploadSections } from "./upload-sections";
import { storageSize, type UploadData } from "./upload-settings";

const permissions = vi.hoisted(() => ["system.read"]);
vi.mock("../../lib/auth-context", () => ({ useAuth: () => ({ staff: { permissions } }) }));

const data: UploadData = {
  rules: {
    images: { enabled: true, mb: 12, blocked: [".png"] },
    svg: { enabled: false, mb: 3 },
    documents: { enabled: true, mb: 4 },
    videos: { enabled: true, mb: 50 },
    optimization: { format: "webp", quality: 81, maxSide: 2000 }
  },
  version: 3,
  formats: {
    images: [".jpg", ".png", ".webp"],
    svg: [".svg"],
    documents: [".pdf"],
    videos: [".mp4"]
  },
  ceilings: { images: 25, svg: 5, documents: 50, videos: 100 },
  scanner: false,
  state: "ready",
  provider: "s3",
  available: null,
  groups: [{ mime: "application/pdf", files: 1, bytes: 1024, provider: "S3" }]
};

describe("File Upload Settings", () => {
  it.each(["en", "ar"] as const)(
    "uses linked tab panels and limits inspection to media readers in %s",
    (locale) => {
      const i18n = createAdminTranslator(locale);
      const render = (canEdit: boolean) =>
        renderToStaticMarkup(
          <AdminI18nContext.Provider value={{ ...i18n, setLocale: vi.fn() }}>
            <UploadSections
              tab="inventory"
              data={data}
              onTab={vi.fn()}
              onEdit={canEdit ? vi.fn() : undefined}
            />
          </AdminI18nContext.Provider>
        );
      permissions.splice(1);
      const readOnly = render(false);
      expect(readOnly).not.toContain(i18n.t("ops.inventory"));
      expect(readOnly).not.toContain('data-column="actions"');
      expect(readOnly).toMatch(
        /-tab-rules" aria-controls="[^"]+-panel-rules" aria-selected="true"/
      );
      expect(readOnly.match(/role="tab"/g)).toHaveLength(3);
      expect(readOnly.match(/ hidden=""/g)).toHaveLength(2);
      expect(readOnly).toContain("JPG, WEBP");
      expect(readOnly).not.toContain("JPG, PNG");
      expect(readOnly).toContain(i18n.t("ops.noFormats"));
      expect(readOnly).toContain(i18n.t("ops.notReported"));
      expect(readOnly).toContain(i18n.number(12) + " MiB");
      expect(readOnly).toContain(i18n.number(25) + " MiB");
      permissions.push("media.read");
      const writable = render(true);
      expect(writable.match(/role="tab"/g)).toHaveLength(4);
      expect(writable.match(/aria-selected="true"/g)).toHaveLength(1);
      expect(writable).toMatch(
        /-tab-inventory" aria-controls="[^"]+-panel-inventory" aria-selected="true"/
      );
      expect(writable).toContain(i18n.t("ops.inventory"));
      expect(writable).toContain(i18n.t("ops.edit") + " " + i18n.t("ops.images"));
      expect(writable).toContain("WebP");
    }
  );
  it("keeps small files distinguishable from zero and uses binary units", () => {
    const { number } = createAdminTranslator("en");
    expect(storageSize(0, number)).toBe("0 B");
    expect(storageSize(512, number)).toBe("512 B");
    expect(storageSize(1536, number)).toBe("1.5 KiB");
    expect(storageSize(1024 ** 3, number)).toBe("1 GiB");
  });
});
