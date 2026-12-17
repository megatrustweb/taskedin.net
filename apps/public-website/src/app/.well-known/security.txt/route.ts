import { buildSecurityTxt } from "../../../lib/security-txt";

export const dynamic = "force-dynamic";

export function GET() {
  const body = buildSecurityTxt(process.env);
  if (!body) {
    return new Response(null, {
      headers: { "Cache-Control": "no-store" },
      status: 404
    });
  }

  return new Response(body, {
    headers: {
      "Cache-Control": "public, max-age=3600, must-revalidate",
      "Content-Type": "text/plain; charset=utf-8"
    },
    status: 200
  });
}
