export type OpenApiAppEnvironment = "development" | "test" | "staging" | "production";

export function shouldExposeOpenApi({
  appEnvironment,
  enabled
}: {
  appEnvironment: OpenApiAppEnvironment;
  enabled: boolean;
}): boolean {
  return enabled && (appEnvironment === "development" || appEnvironment === "test");
}
