import type { MediaFileTypeValue } from "./dto/media.dto.js";
export const MAX_MEDIA_UPLOAD_BYTES = 100 * 1024 * 1024;

export interface MediaPolicy {
  extension: string;
  fileType: MediaFileTypeValue;
  maxBytes: number;
}

const imageMaxBytes = 25 * 1024 * 1024;
const documentMaxBytes = 50 * 1024 * 1024;
export const editableRasterMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/tiff"
]);

export const allowedMediaPolicies = new Map<string, MediaPolicy>([
  ["image/jpeg", { extension: ".jpg", fileType: "IMAGE", maxBytes: imageMaxBytes }],
  ["image/png", { extension: ".png", fileType: "IMAGE", maxBytes: imageMaxBytes }],
  ["image/webp", { extension: ".webp", fileType: "IMAGE", maxBytes: imageMaxBytes }],
  ["image/avif", { extension: ".avif", fileType: "IMAGE", maxBytes: imageMaxBytes }],
  ["image/gif", { extension: ".gif", fileType: "IMAGE", maxBytes: imageMaxBytes }],
  ["image/svg+xml", { extension: ".svg", fileType: "IMAGE", maxBytes: 5 * 1024 * 1024 }],
  ["image/bmp", { extension: ".bmp", fileType: "IMAGE", maxBytes: imageMaxBytes }],
  ["image/tiff", { extension: ".tiff", fileType: "IMAGE", maxBytes: imageMaxBytes }],
  ["image/heic", { extension: ".heic", fileType: "IMAGE", maxBytes: imageMaxBytes }],
  ["image/heif", { extension: ".heif", fileType: "IMAGE", maxBytes: imageMaxBytes }],
  ["video/mp4", { extension: ".mp4", fileType: "VIDEO", maxBytes: MAX_MEDIA_UPLOAD_BYTES }],
  ["video/webm", { extension: ".webm", fileType: "VIDEO", maxBytes: MAX_MEDIA_UPLOAD_BYTES }],
  ["video/quicktime", { extension: ".mov", fileType: "VIDEO", maxBytes: MAX_MEDIA_UPLOAD_BYTES }],
  ["video/ogg", { extension: ".ogv", fileType: "VIDEO", maxBytes: MAX_MEDIA_UPLOAD_BYTES }],
  ["video/x-msvideo", { extension: ".avi", fileType: "VIDEO", maxBytes: MAX_MEDIA_UPLOAD_BYTES }],
  ["video/mpeg", { extension: ".mpeg", fileType: "VIDEO", maxBytes: MAX_MEDIA_UPLOAD_BYTES }],
  ["application/pdf", { extension: ".pdf", fileType: "DOCUMENT", maxBytes: documentMaxBytes }],
  ["text/plain", { extension: ".txt", fileType: "DOCUMENT", maxBytes: documentMaxBytes }],
  ["text/csv", { extension: ".csv", fileType: "DOCUMENT", maxBytes: documentMaxBytes }],
  ["application/rtf", { extension: ".rtf", fileType: "DOCUMENT", maxBytes: documentMaxBytes }],
  ["application/msword", { extension: ".doc", fileType: "DOCUMENT", maxBytes: documentMaxBytes }],
  [
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    { extension: ".docx", fileType: "DOCUMENT", maxBytes: documentMaxBytes }
  ],
  [
    "application/vnd.ms-excel",
    { extension: ".xls", fileType: "DOCUMENT", maxBytes: documentMaxBytes }
  ],
  [
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    { extension: ".xlsx", fileType: "DOCUMENT", maxBytes: documentMaxBytes }
  ],
  [
    "application/vnd.ms-powerpoint",
    { extension: ".ppt", fileType: "DOCUMENT", maxBytes: documentMaxBytes }
  ],
  [
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    { extension: ".pptx", fileType: "DOCUMENT", maxBytes: documentMaxBytes }
  ],
  [
    "application/vnd.oasis.opendocument.text",
    { extension: ".odt", fileType: "DOCUMENT", maxBytes: documentMaxBytes }
  ],
  [
    "application/vnd.oasis.opendocument.spreadsheet",
    { extension: ".ods", fileType: "DOCUMENT", maxBytes: documentMaxBytes }
  ],
  [
    "application/vnd.oasis.opendocument.presentation",
    { extension: ".odp", fileType: "DOCUMENT", maxBytes: documentMaxBytes }
  ]
]);

export const acceptedMediaMimeTypes = [...allowedMediaPolicies.keys()];
