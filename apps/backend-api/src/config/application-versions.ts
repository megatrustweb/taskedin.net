import admin from "../../../admin-dashboard/package.json" with { type: "json" };
import site from "../../../public-website/package.json" with { type: "json" };
import api from "../../package.json" with { type: "json" };

// Keep the dashboard and OpenAPI aligned with the deployed package versions.
export const applicationVersions = Object.freeze({
  admin: admin.version,
  api: api.version,
  public: site.version
});
