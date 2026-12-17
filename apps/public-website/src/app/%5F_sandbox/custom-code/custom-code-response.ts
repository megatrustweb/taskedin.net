import { customCodeContentSecurityPolicy } from "@taskedin/cms-page-builder-engine";

const permissionsPolicy = [
  "accelerometer=()",
  "ambient-light-sensor=()",
  "autoplay=()",
  "battery=()",
  "camera=()",
  "clipboard-read=()",
  "clipboard-write=()",
  "display-capture=()",
  "document-domain=()",
  "encrypted-media=()",
  "fullscreen=()",
  "gamepad=()",
  "geolocation=()",
  "gyroscope=()",
  "hid=()",
  "identity-credentials-get=()",
  "idle-detection=()",
  "local-fonts=()",
  "magnetometer=()",
  "microphone=()",
  "midi=()",
  "otp-credentials=()",
  "payment=()",
  "picture-in-picture=()",
  "publickey-credentials-create=()",
  "publickey-credentials-get=()",
  "screen-wake-lock=()",
  "serial=()",
  "speaker-selection=()",
  "storage-access=()",
  "usb=()",
  "web-share=()",
  "window-management=()",
  "xr-spatial-tracking=()"
].join(", ");

function responseHeaders(nonce: string): HeadersInit {
  return {
    "Cache-Control": "no-store, private",
    "Content-Security-Policy": customCodeContentSecurityPolicy(nonce),
    "Content-Type": "text/html; charset=utf-8",
    "Cross-Origin-Resource-Policy": "same-origin",
    "Permissions-Policy": permissionsPolicy,
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "SAMEORIGIN",
    "X-Robots-Tag": "noindex, nofollow, noarchive"
  };
}

export function customCodeDocumentResponse(document: string, nonce: string): Response {
  return new Response(document, { status: 200, headers: responseHeaders(nonce) });
}

export function customCodeFailureResponse(
  status: 404 | 503,
  language: "ar" | "en",
  nonce: string
): Response {
  const unavailable = status === 503;
  const title =
    language === "ar"
      ? unavailable
        ? "المحتوى المخصص غير متاح مؤقتًا"
        : "المحتوى المخصص غير موجود"
      : unavailable
        ? "Custom content is temporarily unavailable"
        : "Custom content not found";
  const direction = language === "ar" ? "rtl" : "ltr";
  const body = `<!doctype html><html lang="${language}" dir="${direction}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer"><title>${title}</title><style>:root{color-scheme:only light}*{box-sizing:border-box}html,body{margin:0;min-height:100%;background:transparent}body{display:grid;place-items:center;padding:24px;color:#6f6878;font:500 14px/1.5 system-ui,sans-serif;text-align:center}</style></head><body><main>${title}</main></body></html>`;

  return new Response(body, { status, headers: responseHeaders(nonce) });
}
