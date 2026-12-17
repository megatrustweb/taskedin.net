import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readAdminStyles } from "../test/read-admin-styles";

import { createAdminTranslator } from "./translator";

const mediaComponents = [
  "media-actions-menu.tsx",
  "media-browser.tsx",
  "media-dialog.tsx",
  "media-grid.tsx",
  "media-image-editor-dialog.tsx",
  "media-library-dialog.tsx",
  "media-metadata-dialog.tsx",
  "media-picker.tsx",
  "media-table.tsx",
  "media-thumbnail.tsx",
  "media-upload-panel.tsx",
  "media-viewer-dialog.tsx"
] as const;

describe("Admin Media localization", () => {
  const arabic = createAdminTranslator("ar");

  it("uses professional Arabic for the library, upload queue, metadata, and image editor", () => {
    expect(arabic.t("media.page.title" as never)).toBe("مكتبة الوسائط");
    expect(arabic.t("media.upload.title" as never)).toBe("إضافة وسائط جديدة");
    expect(arabic.t("media.metadata.title" as never)).toBe("تعديل بيانات الوسائط");
    expect(arabic.t("media.editor.title" as never)).toBe("تحرير الصورة");
    expect(arabic.t("media.folders.unfiled" as never)).toBe("وسائط غير مصنفة");
  });

  it("localizes Arabic selection, upload, results, and usage plurals", () => {
    expect(arabic.plural("media.selection.count" as never, 0)).toBe("لم يتم تحديد أي وسائط");
    expect(arabic.plural("media.selection.count" as never, 2)).toBe("عنصرا وسائط محددان");
    expect(arabic.plural("media.upload.fileCount" as never, 7)).toBe("٧ ملفات");
    expect(arabic.plural("media.results.count" as never, 3)).toBe("٣ ملفات مطابقة");
    expect(arabic.plural("media.usage.count" as never, 1)).toBe("مستخدمة في وجهة واحدة");
  });

  it("routes every media surface through the Admin i18n provider", () => {
    for (const file of mediaComponents) {
      const source = readFileSync(new URL(`../components/media/${file}`, import.meta.url), "utf8");
      expect(source, file).toContain("useAdminI18n");
    }
  });

  it("uses safe localized per-file fallbacks instead of arbitrary exceptions", () => {
    const upload = readFileSync(
      new URL("../components/media/media-upload-panel.tsx", import.meta.url),
      "utf8"
    );
    const editor = readFileSync(
      new URL("../components/media/media-image-editor-dialog.tsx", import.meta.url),
      "utf8"
    );
    expect(upload).not.toContain("uploadError instanceof Error ? uploadError.message");
    expect(editor).not.toContain("saveError instanceof Error ? saveError.message");
    expect(upload).toContain("media.upload.errors.fileFallback");
  });

  it("keeps the viewer and editor coordinate surfaces LTR without mirroring images", () => {
    const css = readAdminStyles();
    expect(css).toMatch(/\.media-viewer__stage[\s\S]*?direction:\s*ltr/);
    expect(css).toMatch(/\.media-image-editor__cropper[\s\S]*?direction:\s*ltr/);
    expect(css).not.toMatch(
      /\[dir=["']rtl["']\][^{]*(?:media-viewer|media-image-editor)[^{]*\{[^}]*scaleX\(-1\)/
    );
  });
});
