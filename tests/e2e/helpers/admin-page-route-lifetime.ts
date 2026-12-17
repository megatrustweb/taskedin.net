import type { Page } from "@playwright/test";

export async function withAdminPageRoutes<T extends Pick<Page, "unrouteAll">>(
  page: T,
  use: (page: T) => Promise<void>
) {
  try {
    await use(page);
  } finally {
    await page.unrouteAll({ behavior: "ignoreErrors" });
  }
}
