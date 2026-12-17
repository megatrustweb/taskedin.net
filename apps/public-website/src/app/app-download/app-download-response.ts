const responseHeaders = {
  "Cache-Control": "no-store, private",
  "X-Robots-Tag": "noindex, nofollow"
} as const;

export function appDownloadRedirectResponse(location: string) {
  return new Response(null, {
    status: 302,
    headers: { ...responseHeaders, Location: location }
  });
}

export function appDownloadFailureResponse(status: 404 | 503) {
  const unavailable = status === 503;
  const title = unavailable ? "Download temporarily unavailable" : "Download link not found";
  const arabicTitle = unavailable ? "رابط التحميل غير متاح مؤقتًا" : "رابط التحميل غير موجود";
  const body = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="robots" content="noindex,nofollow"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body><main><img src="/brand/taskedin-favicon.png" alt="Taskedin" width="64" height="64"><h1>${title}</h1><p lang="ar" dir="rtl">${arabicTitle}</p><a href="/">Return to Taskedin</a></main></body></html>`;
  return new Response(body, {
    status,
    headers: { ...responseHeaders, "Content-Type": "text/html; charset=utf-8" }
  });
}
