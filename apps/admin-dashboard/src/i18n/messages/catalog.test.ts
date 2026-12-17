import { describe, expect, it } from "vitest";

import { createAdminTranslator } from "../translator";
import { adminPluralCategories, adminPluralKeys, arMessages, enMessages } from "./catalog";

const themeKeys = [
  "shell.theme.menuLabel",
  "shell.theme.trigger",
  "shell.theme.light",
  "shell.theme.dark",
  "shell.theme.system"
] as const;

function placeholders(message: string) {
  return [...message.matchAll(/\{([A-Za-z][A-Za-z0-9_]*)\}/g)].map((match) => match[1]).sort();
}

describe("Admin message catalogue", () => {
  it("keeps exact English and Arabic key parity", () => {
    expect(Object.keys(arMessages).sort()).toEqual(Object.keys(enMessages).sort());
  });

  it("keeps interpolation placeholders compatible in both locales", () => {
    for (const key of Object.keys(enMessages) as Array<keyof typeof enMessages>) {
      expect(placeholders(arMessages[key]), key).toEqual(placeholders(enMessages[key]));
    }
  });

  it("includes and interpolates the complete bilingual Appearance catalogue", () => {
    for (const key of themeKeys) {
      expect(enMessages[key], key).toBeTypeOf("string");
      expect(arMessages[key], key).toBeTypeOf("string");
    }

    expect(createAdminTranslator("en").t("shell.theme.trigger", { mode: "Dark" })).toBe(
      "Current appearance: Dark. Choose display mode"
    );
    expect(createAdminTranslator("ar").t("shell.theme.trigger", { mode: "داكن" })).toBe(
      "المظهر الحالي: داكن. اختر وضع العرض"
    );
  });

  it("includes every approved plural category for each plural base", () => {
    for (const base of adminPluralKeys) {
      for (const category of adminPluralCategories) {
        expect(enMessages[`${base}.${category}` as keyof typeof enMessages]).toBeTypeOf("string");
        expect(arMessages[`${base}.${category}` as keyof typeof arMessages]).toBeTypeOf("string");
      }
    }
  });

  it("uses the approved professional Arabic CMS terminology", () => {
    expect(arMessages["shell.navigation.dashboard"]).toBe("لوحة التحكم");
    expect(arMessages["shell.navigation.mediaLibrary"]).toBe("مكتبة الوسائط");
    expect(arMessages["shell.navigation.blocksLibrary"]).toBe("مكتبة الأقسام");
    expect(arMessages["common.entities.section.one"]).toBe("قسم");
    expect(arMessages["common.entities.template.one"]).toBe("قالب");
    expect(arMessages["shell.navigation.pageBuilder"]).toBe("منشئ الصفحات");
    expect(arMessages["shell.navigation.contentCollections"]).toBe("مجموعات المحتوى");
  });
});
