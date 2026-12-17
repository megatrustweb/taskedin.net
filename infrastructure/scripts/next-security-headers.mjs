const permissionsPolicy =
  "accelerometer=(), camera=(), geolocation=(), gyroscope=(), magnetometer=(), microphone=(), payment=(), usb=()";

export const customCodeSandboxPermissionsPolicy = [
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

export const browserBaselineHeaders = Object.freeze([
  Object.freeze({ key: "Permissions-Policy", value: permissionsPolicy }),
  Object.freeze({ key: "Referrer-Policy", value: "no-referrer" }),
  Object.freeze({ key: "X-Content-Type-Options", value: "nosniff" })
]);

export function nextBrowserSecurityHeaderRule() {
  return {
    headers: browserBaselineHeaders.map((header) => ({ ...header })),
    source: "/:path*"
  };
}
