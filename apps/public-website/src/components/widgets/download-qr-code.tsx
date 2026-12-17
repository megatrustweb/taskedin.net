import { QRCodeSVG } from "qrcode.react";

export function DownloadQrCode({ label, value }: Readonly<{ label: string; value: string }>) {
  return (
    <span
      className="download-qr__code"
      data-color-scheme-boundary="fixed-light"
      data-qr-quiet-zone-modules="4"
    >
      <QRCodeSVG
        aria-hidden="true"
        bgColor="#ffffff"
        boostLevel
        fgColor="#24143f"
        focusable="false"
        imageSettings={{
          excavate: true,
          height: 26,
          src: "/brand/taskedin-favicon.png",
          width: 26
        }}
        level="H"
        marginSize={4}
        size={128}
        title={label}
        value={value}
      />
    </span>
  );
}
