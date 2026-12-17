import { BadRequestException, ServiceUnavailableException } from "@nestjs/common";
import { execFile } from "node:child_process";
import { isAbsolute } from "node:path";

// Additional format checks complement the PNG, JPEG, GIF, WebP, PDF and SVG checks.
export function validateExtraContent(extension: string, header: Buffer) {
  const ascii = header.toString("latin1");
  const starts = (hex: string) =>
    header.subarray(0, hex.length / 2).equals(Buffer.from(hex, "hex"));
  const ftyp = ascii.slice(4, 8) === "ftyp";
  function valid() {
    switch (extension) {
      case ".avif":
        return ftyp && /avif|avis/.test(ascii.slice(8, 64));
      case ".heic":
      case ".heif":
        return ftyp && /heic|heix|hevc|mif1|msf1/.test(ascii.slice(8, 64));
      case ".bmp":
        return ascii.startsWith("BM");
      case ".tiff":
        return starts("49492a00") || starts("4d4d002a");
      case ".mp4":
        return ftyp && /isom|iso[2-9]|mp4[12]|avc1|dash|M4V |3gp/.test(ascii.slice(8, 64));
      case ".mov":
        return ["ftyp", "wide", "mdat", "moov"].includes(ascii.slice(4, 8));
      case ".webm":
        return starts("1a45dfa3") && ascii.includes("webm");
      case ".avi":
        return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "AVI ";
      case ".ogv":
        return ascii.startsWith("OggS");
      case ".mpeg":
        return starts("000001ba") || starts("000001b3");
      case ".rtf":
        return ascii.startsWith("{\\rtf");
      case ".csv":
      case ".txt":
        return !header.includes(0) && !/^\s*(?:<html|<!doctype\s+html|<script|<svg)/i.test(ascii);
      case ".doc":
      case ".xls":
      case ".ppt":
        return starts("d0cf11e0a1b11ae1");
      case ".docx":
      case ".xlsx":
      case ".pptx":
      case ".odt":
      case ".ods":
      case ".odp":
        return starts("504b0304");
      default:
        return true;
    }
  }
  if (!valid()) throw new BadRequestException("File content does not match the upload type.");
}

// This executable can only be set by the operator, never via an HTTP request.
export async function scanNewUpload(path: string) {
  const scanner = process.env.TASKEDIN_CLAMSCAN_PATH;
  if (!scanner) return;
  const unavailable = () => new ServiceUnavailableException("File scanning is unavailable.");
  if (!isAbsolute(scanner) || !isAbsolute(path)) throw unavailable();
  await new Promise<void>((resolve, reject) => {
    execFile(
      scanner,
      ["--no-summary", "--infected", path],
      { timeout: 30000, maxBuffer: 16384, windowsHide: true, shell: false },
      (error) => {
        if (!error) resolve();
        else
          reject(
            error.code === 1
              ? new BadRequestException("File rejected by malware scanner.")
              : unavailable()
          );
      }
    );
  });
}
