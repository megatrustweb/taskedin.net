export function adminFramePolicy(requestHost: string | null) {
  return {
    adminSiteUrl: process.env.ADMIN_SITE_URL,
    deploymentEnvironment: process.env.APP_ENV ?? process.env.NODE_ENV,
    publicSiteUrl: process.env.PUBLIC_SITE_URL,
    requestHost,
    target: "admin" as const
  };
}
