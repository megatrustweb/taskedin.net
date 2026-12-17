import { test as base } from "@playwright/test";

import { withAdminPageRoutes } from "./admin-page-route-lifetime";

export const test = base.extend({
  page: async ({ page }, use) => {
    await withAdminPageRoutes(page, use);
  }
});
