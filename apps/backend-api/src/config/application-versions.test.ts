import { describe, expect, it } from "vitest";
import { applicationVersions, dashboardVersions } from "./application-versions.js";
import admin from "../../../admin-dashboard/package.json" with { type: "json" };
import site from "../../../public-website/package.json" with { type: "json" };
import api from "../../package.json" with { type: "json" };

describe("release labels", () => {
  it("uses the complete version from each application manifest", () => {
    expect(applicationVersions.public).toBe(site.version);
    expect(applicationVersions.admin).toBe(admin.version);
    expect(applicationVersions.api).toBe(api.version);
    expect(dashboardVersions({})).toEqual(applicationVersions);
  });

  it("preserves zero patches and keeps display overrides out of OpenAPI", () => {
    const labels = dashboardVersions({
      ADMIN_APP_VERSION: "  ",
      API_APP_VERSION: " 2.1.0 ",
      PUBLIC_APP_VERSION: "1.10.0"
    });
    expect(labels).toEqual({ admin: admin.version, api: "2.1.0", public: "1.10.0" });
    expect(applicationVersions.api).toBe(api.version);
  });
});
