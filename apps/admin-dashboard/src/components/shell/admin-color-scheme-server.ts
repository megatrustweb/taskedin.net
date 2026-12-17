import "server-only";

import { cookies } from "next/headers";

import {
  ADMIN_COLOR_SCHEME_COOKIE_KEY,
  parseAdminColorScheme,
  type AdminColorSchemePreference
} from "./admin-color-scheme";

export async function readAdminColorScheme(): Promise<AdminColorSchemePreference> {
  const cookieStore = await cookies();
  return parseAdminColorScheme(cookieStore.get(ADMIN_COLOR_SCHEME_COOKIE_KEY)?.value);
}
