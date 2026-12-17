import {
  policyRichTextMaximumLength,
  preparePolicyDocument,
  sanitizePolicyRichText
} from "./policy-rich-text.ts";

// Articles and policy documents share the same semantic HTML policy. Images are
// independent Media Library references and never pass through this HTML channel.
export const blogRichTextMaximumLength = policyRichTextMaximumLength;
export const sanitizeBlogRichText = sanitizePolicyRichText;

export function prepareBlogDocument(input: unknown, headingPrefix = "blog") {
  return preparePolicyDocument(input, headingPrefix);
}
