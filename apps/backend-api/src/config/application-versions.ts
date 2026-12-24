import admin from "../../../admin-dashboard/package.json" with { type: "json" };
import site from "../../../public-website/package.json" with { type: "json" };
import api from "../../package.json" with { type: "json" };

// Keep the dashboard and OpenAPI aligned with the deployed package versions.
export const applicationVersions = Object.freeze({
  admin: admin.version,
  api: api.version,
  public: site.version
});

// Operator-supplied labels belong only on the authenticated dashboard.
export function dashboardVersions(env: NodeJS.ProcessEnv) {
  return Object.freeze({
    admin: env.ADMIN_APP_VERSION?.trim() || applicationVersions.admin,
    api: env.API_APP_VERSION?.trim() || applicationVersions.api,
    public: env.PUBLIC_APP_VERSION?.trim() || applicationVersions.public
  });
}
