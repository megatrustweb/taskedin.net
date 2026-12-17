import {
  publicRouteResolutionSchema,
  type PublicRouteResolution
} from "@taskedin/shared-types-validation";

export async function probePublicRouteResolution(
  baseUrl: string,
  path: string
): Promise<PublicRouteResolution | null> {
  try {
    const query = new URLSearchParams({ path });
    const response = await fetch(baseUrl + "/public/route-resolution?" + query, {
      cache: "no-store",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(5000)
    });
    if (!response.ok) return null;
    const parsed = publicRouteResolutionSchema.safeParse(await response.json());
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
