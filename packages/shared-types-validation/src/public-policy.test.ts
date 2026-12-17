import { describe, expect, it } from "vitest";

import {
  publicPolicyCtaContentSchema,
  publicPolicyDateSchema,
  publicPolicyDocumentContentSchema,
  publicPolicyDocumentSettingsSchema,
  publicPolicyHeroSettingsSchema,
  publicPolicyRelatedContentSchema
} from "./public-policy.ts";

describe("public policy contracts", () => {
  it("accepts nullable real ISO dates and rejects malformed calendar dates", () => {
    expect(
      publicPolicyHeroSettingsSchema.parse({ effectiveDate: null, lastUpdatedDate: "2026-08-06" })
    ).toMatchObject({ effectiveDate: null, lastUpdatedDate: "2026-08-06" });
    expect(publicPolicyDateSchema.safeParse("2026-02-29").success).toBe(false);
    expect(publicPolicyDateSchema.safeParse("06/08/2026").success).toBe(false);
  });

  it("allows only pending or approved copy state and rejects arbitrary settings", () => {
    expect(
      publicPolicyDocumentSettingsSchema.safeParse({
        copyStatus: "pending",
        showTableOfContents: true
      }).success
    ).toBe(true);
    expect(
      publicPolicyDocumentSettingsSchema.safeParse({
        copyStatus: "published",
        showTableOfContents: true
      }).success
    ).toBe(false);
    expect(
      publicPolicyDocumentSettingsSchema.safeParse({
        copyStatus: "approved",
        rawCss: "display:none",
        showTableOfContents: true
      }).success
    ).toBe(false);
  });

  it("caps each localized legal document at 100,000 characters", () => {
    const base = {
      emptyState: "Not available",
      pendingNotice: "Pending approval",
      tableOfContentsLabel: "On this page"
    };
    expect(
      publicPolicyDocumentContentSchema.safeParse({ ...base, html: "x".repeat(100_000) }).success
    ).toBe(true);
    expect(
      publicPolicyDocumentContentSchema.safeParse({ ...base, html: "x".repeat(100_001) }).success
    ).toBe(false);
  });

  it("accepts at most four stable-ID cards with allowlisted icons and safe internal paths", () => {
    const card = {
      actionLabel: "Read",
      actionLink: "/privacy-policy",
      description: "Description",
      iconKey: "privacy",
      id: "privacy",
      title: "Privacy"
    };
    expect(
      publicPolicyRelatedContentSchema.safeParse({ title: "Related", cards: Array(4).fill(card) })
        .success
    ).toBe(true);
    expect(
      publicPolicyRelatedContentSchema.safeParse({ title: "Related", cards: Array(5).fill(card) })
        .success
    ).toBe(false);
    expect(
      publicPolicyRelatedContentSchema.safeParse({
        title: "Related",
        cards: [{ ...card, actionLink: "javascript:alert(1)" }]
      }).success
    ).toBe(false);
    expect(
      publicPolicyRelatedContentSchema.safeParse({
        title: "Related",
        cards: [{ ...card, iconKey: "cookie" }]
      }).success
    ).toBe(false);
  });

  it("supports a missing CTA destination without accepting unsafe links", () => {
    expect(
      publicPolicyCtaContentSchema.safeParse({ title: "Questions?", actionLink: null }).success
    ).toBe(true);
    expect(
      publicPolicyCtaContentSchema.safeParse({
        title: "Questions?",
        actionLink: "https://outside.example"
      }).success
    ).toBe(false);
  });

  it("supports managed destinations for related cards and the policy CTA", () => {
    const card = {
      actionLabel: "Read",
      actionPageId: "terms-page",
      description: "Description",
      iconKey: "terms",
      id: "terms",
      title: "Terms"
    };

    expect(
      publicPolicyRelatedContentSchema.safeParse({ title: "Related", cards: [card] }).success
    ).toBe(true);
    expect(
      publicPolicyRelatedContentSchema.safeParse({
        title: "Related",
        cards: [{ ...card, actionExternalLinkKey: "legal_docs" }]
      }).success
    ).toBe(false);
    expect(
      publicPolicyCtaContentSchema.safeParse({
        title: "Questions?",
        actionLabel: "Contact us",
        actionExternalLinkKey: "support_form"
      }).success
    ).toBe(true);
  });
});
