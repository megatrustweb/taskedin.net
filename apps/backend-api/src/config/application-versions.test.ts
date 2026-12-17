import { describe, expect, it } from "vitest";
import { applicationVersions } from "./application-versions.js";
import admin from "../../../admin-dashboard/package.json" with { type: "json" };
import site from "../../../public-website/package.json" with { type: "json" };
import api from "../../package.json" with { type: "json" };

describe("release labels", () => {
  it("uses the complete version from each application manifest", () => {
    expect(applicationVersions.public).toBe(site.version);
    expect(applicationVersions.admin).toBe(admin.version);
    expect(applicationVersions.api).toBe(api.version);
  });
});
