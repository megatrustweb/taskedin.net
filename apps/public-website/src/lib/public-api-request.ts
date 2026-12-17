import { getApiBaseUrl } from "./api-base-url";

export type NextFetchInit = RequestInit & { next?: { revalidate?: number; tags?: string[] } };

export class PublicApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly statusText: string
  ) {
    super(message);
    this.name = "PublicApiError";
  }
}

export function invalidPublicApiResponse(path: string): PublicApiError {
  return new PublicApiError(
    `Public API returned an invalid response: ${path}`,
    502,
    "Invalid Response"
  );
}

export async function publicRequest<T>(path: string, init: NextFetchInit = {}): Promise<T> {
  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(init.headers ?? {})
    }
  });

  if (!response.ok) {
    throw new PublicApiError(
      `Public API request failed: ${response.status} ${response.statusText}`,
      response.status,
      response.statusText
    );
  }

  try {
    return (await response.json()) as T;
  } catch {
    throw invalidPublicApiResponse(path);
  }
}
