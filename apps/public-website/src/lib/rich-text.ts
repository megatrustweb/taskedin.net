const unsafeTagPattern = /<\/?(script|iframe|object|embed|form|input|button|style)\b[^>]*>/gi;
const eventAttributePattern = /\s+on[a-z]+\s*=\s*(".*?"|'.*?'|[^\s>]+)/gi;
const javascriptUrlPattern = /\s+(href|src)\s*=\s*("|')\s*javascript:[\s\S]*?\2/gi;

export function sanitizeHtml(html: string) {
  return html
    .replace(unsafeTagPattern, "")
    .replace(eventAttributePattern, "")
    .replace(javascriptUrlPattern, "");
}

export function plainTextFromHtml(html: string) {
  return sanitizeHtml(html)
    .replace(/<br\s*\/?\s*>/gi, " ")
    .replace(/<\/p\s*>/gi, " ")
    .replace(/<\/li\s*>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\s+/g, " ")
    .trim();
}
