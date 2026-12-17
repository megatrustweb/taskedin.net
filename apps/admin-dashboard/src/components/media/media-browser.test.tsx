import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AdminI18nTestProvider } from "../../i18n/test-utils";
import { SnackbarProvider } from "../snackbar-provider";
import { MediaBrowser } from "./media-browser";

const session = vi.hoisted(() => ({ permissions: ["media.read"] }));
vi.mock("../../lib/auth-context", () => ({
  useAuth: () => ({ api: {}, staff: session })
}));

function renderLibrary(locale: "en" | "ar", writable: boolean) {
  session.permissions = writable ? ["media.read", "media.write"] : ["media.read"];
  return renderToStaticMarkup(
    <AdminI18nTestProvider locale={locale}>
      <SnackbarProvider>
        <MediaBrowser selectionMode={!writable} />
      </SnackbarProvider>
    </AdminI18nTestProvider>
  );
}

describe("media browser", () => {
  it.each([
    ["ar", "البحث في الوسائط", "إنشاء مجلد رئيسي"],
    ["en", "Search media", "Create a root folder"]
  ] as const)(
    "keeps navigation available and folder actions permission-bound in %s",
    (locale, search, create) => {
      const picker = renderLibrary(locale, false);
      expect(picker).toContain(search);
      expect(picker).toContain('class="media-folder-tree"');
      expect(picker).not.toContain(create);

      const manager = renderLibrary(locale, true);
      expect(manager).toContain(search);
      expect(manager).toContain(create);
      expect(manager).toContain('aria-busy="true"');
    }
  );
});
