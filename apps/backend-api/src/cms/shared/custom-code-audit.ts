import { createHash } from "node:crypto";

import { utf8ByteLength, type CustomCodeWrite } from "@taskedin/shared-types-validation";

const customCodeFields = [
  ["contentAr.html", (source: CustomCodeWrite) => source.contentAr.html],
  ["contentEn.html", (source: CustomCodeWrite) => source.contentEn.html],
  ["config.css", (source: CustomCodeWrite) => source.config.css],
  ["config.javascript", (source: CustomCodeWrite) => source.config.javascript]
] as const;

export interface CustomCodeAuditMetadata extends Record<string, unknown> {
  customCodeFields: Record<string, { utf8Bytes: number; sha256: string }>;
}

export function customCodeAuditMetadata(source: CustomCodeWrite): CustomCodeAuditMetadata {
  return {
    customCodeFields: Object.fromEntries(
      customCodeFields.map(([field, select]) => {
        const value = select(source);
        return [
          field,
          {
            utf8Bytes: utf8ByteLength(value),
            sha256: createHash("sha256").update(value, "utf8").digest("hex")
          }
        ];
      })
    )
  };
}
