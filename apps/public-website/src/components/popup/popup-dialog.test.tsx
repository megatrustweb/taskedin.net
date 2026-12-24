import {
  defaultPopupLeadFormLabels,
  type PublicPopupCampaign
} from "@taskedin/shared-types-validation";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { PopupDialog } from "./popup-dialog";
import * as formLoader from "./popup-form-loader";

const campaign: PublicPopupCampaign = {
  id: "campaign-1",
  kind: "OFFER",
  publicRevision: 1,
  delayMs: 3000,
  content: {
    headline: "A <highlight>special</highlight> offer",
    description: "Description",
    benefits: [{ id: "one", text: "Benefit" }],
    ctaLabel: "Subscribe",
    dismissLabel: "Don't show again",
    closeLabel: "Close",
    imageAlt: "Offer image"
  },
  cta: { href: "/pricing", openInNewTab: false },
  media: {
    id: "media-1",
    url: "/offer.webp",
    mimeType: "image/webp",
    width: 1200,
    height: 900,
    altText: "Offer image",
    variants: [
      {
        url: "/offer-384.webp",
        mimeType: "image/webp",
        width: 384,
        height: 288
      },
      {
        url: "/offer-768.webp",
        mimeType: "image/webp",
        width: 768,
        height: 576
      }
    ]
  }
};

const contactCampaign: PublicPopupCampaign = {
  id: "contact-campaign",
  kind: "CONTACT_FORM",
  publicRevision: 1,
  delayMs: 3000,
  content: {
    headline: "Contact our team",
    description: "Tell us how we can help.",
    dismissLabel: "Don't show again",
    closeLabel: "Close contact form",
    imageAlt: "Contact team",
    formLabels: defaultPopupLeadFormLabels("en")
  },
  cta: null,
  media: {
    id: "contact-media",
    url: "/contact.webp",
    mimeType: "image/webp",
    width: 900,
    height: 1200,
    altText: "Contact team",
    variants: []
  }
};

describe("PopupDialog", () => {
  it("shows benefit images and gallery colors, centering the copy only for empty offers", () => {
    if (campaign.kind !== "OFFER") throw new Error("Offer fixture missing");
    const render = (value: PublicPopupCampaign) =>
      renderToStaticMarkup(
        <PopupDialog
          campaign={value}
          language="en"
          onClose={vi.fn()}
          onCta={vi.fn()}
          persistent={false}
          setPersistent={vi.fn()}
        />
      );
    const html = render({
      ...campaign,
      content: {
        ...campaign.content,
        benefits: [
          { id: "image", text: "Picture", iconMediaId: "icon" },
          { id: "gallery", text: "Colored", iconKey: "globe", iconColor: "#5c4ca0" }
        ]
      },
      benefitImages: [{ id: "icon", url: "/uploads/tiny.webp" }]
    });
    expect(html).toContain("/uploads/tiny.webp");
    expect(html).toContain("color:#5c4ca0");
    expect(html).not.toContain("data-message-only");
    const empty = render({ ...campaign, content: { ...campaign.content, benefits: [] } });
    expect(empty).toContain('data-message-only="true"');
    expect(empty).not.toContain("promotional-popup__benefits");
  });
  it("renders labelled modal semantics, content, media, benefit, CTA, and 44px close class", () => {
    const markup = renderToStaticMarkup(
      <PopupDialog
        campaign={campaign}
        language="en"
        onClose={vi.fn()}
        onCta={vi.fn()}
        persistent={false}
        setPersistent={vi.fn()}
      />
    );
    expect(markup).toContain('role="dialog"');
    expect(markup).toContain('aria-modal="true"');
    expect(markup).toContain("data-page-scroll-native");
    expect(markup).toContain('aria-labelledby="popup-campaign-1-title"');
    expect(markup).toContain('aria-describedby="popup-campaign-1-description"');
    expect(markup).toContain('id="popup-campaign-1-description"');
    expect(markup).toContain("special");
    expect(markup).toContain("Benefit");
    expect(markup).toContain("checklist-mark");
    expect(markup).toContain("/offer.webp");
    expect(markup).toContain('data-wide="true"');
    expect(markup).toContain(
      '<picture style="--popup-art-width:calc(clamp(144px, 24svh, 224px) * 1200 / 900)'
    );
    expect(markup).toContain('type="image/webp"');
    expect(markup).toContain(
      'srcSet="/offer-384.webp 384w, /offer-768.webp 768w, /offer.webp 1200w"'
    );
    expect(markup).toContain(
      'sizes="(max-width: 599px) min(calc(100vw - 56px), calc(clamp(144px, 24svh, 224px) * 1200 / 900))'
    );
    expect(markup).toContain('href="/pricing"');
    expect(markup).toContain(
      'data-analytics-params="{&quot;action&quot;:&quot;cta&quot;,&quot;campaignId&quot;:&quot;campaign-1&quot;}"'
    );
    expect(markup).toContain("promotional-popup__close");
  });

  it("omits CTA markup when no destination exists", () => {
    const noCta = { ...campaign, cta: null, content: { ...campaign.content, ctaLabel: "" } };
    const markup = renderToStaticMarkup(
      <PopupDialog
        campaign={noCta}
        language="ar"
        onClose={vi.fn()}
        onCta={vi.fn()}
        persistent={false}
        setPersistent={vi.fn()}
      />
    );
    expect(markup).not.toContain('data-analytics-event="popup_cta_click"');
    expect(markup).toContain('dir="rtl"');
  });

  it("uses the real CTA without analytics in protected preview mode", () => {
    const markup = renderToStaticMarkup(
      <PopupDialog
        campaign={campaign}
        language="en"
        onClose={vi.fn()}
        onCta={vi.fn()}
        persistent={false}
        preview
        setPersistent={vi.fn()}
      />
    );
    expect(markup).toContain('href="/pricing"');
    expect(markup).not.toContain("data-analytics-event");
  });

  it("keeps the entire contact preview pending while the form first loads", () => {
    const coldForm = vi.spyOn(formLoader, "loadedPopupForm").mockReturnValue(undefined);
    try {
      const pending = renderToStaticMarkup(
        <PopupDialog
          campaign={contactCampaign}
          language="en"
          onClose={vi.fn()}
          onCta={vi.fn()}
          persistent={false}
          preview
          setPersistent={vi.fn()}
        />
      );
      expect(coldForm).toHaveBeenCalled();
      expect(pending).not.toContain('role="dialog"');
    } finally {
      coldForm.mockRestore();
    }
  });

  it("renders the contact form variant without offer benefits or CTA markup", async () => {
    await formLoader.preloadPopupForm();
    const markup = renderToStaticMarkup(
      <PopupDialog
        campaign={contactCampaign}
        language="en"
        onClose={vi.fn()}
        onCta={vi.fn()}
        persistent={false}
        preview
        setPersistent={vi.fn()}
      />
    );

    expect(markup).toContain("promotional-popup__dialog--contact");
    expect(markup).toContain("Contact our team");
    for (const name of ["firstName", "lastName", "phone", "email", "companyName", "role"]) {
      expect(markup).toContain(`name="${name}"`);
    }
    expect(markup).not.toContain('name="country"');
    expect(markup).not.toContain('name="requestTypeId"');
    expect(markup).not.toContain('name="message"');
    expect(markup).not.toContain("promotional-popup__benefits");
    expect(markup).not.toContain("promotional-popup__cta");
  });

  it("passes live Page context only outside protected preview", async () => {
    await formLoader.preloadPopupForm();
    const markup = renderToStaticMarkup(
      <PopupDialog
        campaign={contactCampaign}
        language="en"
        onClose={vi.fn()}
        onCta={vi.fn()}
        pageId="11111111-1111-4111-8111-111111111111"
        persistent={false}
        setPersistent={vi.fn()}
      />
    );

    expect(markup).toContain('name="firstName"');
    expect(markup).toContain('aria-label="Close contact form"');
  });

  it("includes select and textarea controls in the focus trap", () => {
    const source = readFileSync(new URL("./popup-dialog.tsx", import.meta.url), "utf8");
    expect(source).toContain("select:not([disabled])");
    expect(source).toContain("textarea:not([disabled])");
  });
});
