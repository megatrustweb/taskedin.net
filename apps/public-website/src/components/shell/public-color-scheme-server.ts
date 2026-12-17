import { cookies } from "next/headers";

import {
  PUBLIC_COLOR_SCHEME_COOKIE_KEY,
  parsePublicColorScheme,
  type PublicColorSchemePreference
} from "../../lib/public-color-scheme";

export async function readPublicColorScheme(): Promise<PublicColorSchemePreference> {
  const cookieStore = await cookies();
  return parsePublicColorScheme(cookieStore.get(PUBLIC_COLOR_SCHEME_COOKIE_KEY)?.value);
}
