import { createDocumentSecurityContext } from "@taskedin/shared-types-validation";
import { NextResponse, type NextRequest } from "next/server";
import { adminFramePolicy } from "./lib/admin-frame-policy";

export function proxy(request: NextRequest) {
  const security = createDocumentSecurityContext({
    ...adminFramePolicy(request.headers.get("host")),
    pathname: request.nextUrl.pathname
  });
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("content-security-policy", security.contentSecurityPolicy);
  requestHeaders.set("x-nonce", security.nonce);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("Content-Security-Policy", security.contentSecurityPolicy);
  response.headers.set("X-Robots-Tag", "noindex, nofollow, noarchive, nosnippet");
  return response;
}

export const config = {
  matcher: ["/((?!api|uploads|_next/static|_next/image|brand|favicon.ico).*)"]
};
