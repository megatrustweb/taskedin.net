import { sanitizePublicHttpUrl } from "@taskedin/shared-types-validation/public-url-sanitizers";

import { DownloadQrCode } from "./download-qr-code";

export function DownloadQr({
  description,
  label,
  url
}: Readonly<{ description: string; label: string; url: string }>) {
  const safeUrl = sanitizePublicHttpUrl(url);
  if (!safeUrl) return null;

  const accessibleLabel = label || description || safeUrl;

  return (
    <a
      aria-label={`${accessibleLabel}: ${safeUrl}`}
      className="download-qr"
      data-preserve-media-colors="true"
      href={safeUrl}
      rel="noopener noreferrer"
      target="_blank"
    >
      <DownloadQrCode label={accessibleLabel} value={safeUrl} />
      {label ? <strong>{label}</strong> : null}
      {description ? <small>{description}</small> : null}
    </a>
  );
}
