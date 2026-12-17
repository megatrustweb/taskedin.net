export const publicFeatureRedirectMappings = [
  ["business-management", "project-task-management"],
  ["custom-interface", "custom-workspaces"],
  ["data-safety-documentation", "roles-permissions"],
  ["self-hosting", "roles-permissions"],
  ["task-execution-tracking", "project-task-management"],
  ["meeting-minutes", "meetings-decisions"],
  ["smart-dashboards", "detailed-reports"],
  ["knowledge-base", "comments-files-updates"],
  ["approvals", "goals-responsibilities"]
] as const;

const localePrefixes = ["", "/ar", "/en"] as const;

export const publicFeatureRedirectSeeds = publicFeatureRedirectMappings.flatMap(
  ([sourceSlug, targetSlug]) =>
    localePrefixes.map((localePrefix) => ({
      sourcePath: `${localePrefix}/features/${sourceSlug}`,
      statusCode: 301 as const,
      targetPath: `${localePrefix}/features/${targetSlug}`
    }))
);
