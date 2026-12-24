import { defaultServiceRequestFormLabels as sharedDefaultServiceRequestFormLabels } from "@taskedin/shared-types-validation";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { defaultServiceRequestFormLabels, ServiceRequestForm } from "./service-request-form";

describe("ServiceRequestForm", () => {
  it("uses the shared bilingual popup-label defaults", () => {
    expect(defaultServiceRequestFormLabels("ar")).toEqual(
      sharedDefaultServiceRequestFormLabels("ar")
    );
    expect(defaultServiceRequestFormLabels("en")).toEqual(
      sharedDefaultServiceRequestFormLabels("en")
    );
  });

  it("renders managed labels and the public-safe request-type shape", () => {
    const labels = sharedDefaultServiceRequestFormLabels("en");
    const markup = renderToStaticMarkup(
      <ServiceRequestForm
        countries={[{ code: "SA", label: "Saudi Arabia" }]}
        idPrefix="popup-contact"
        labels={labels}
        language="en"
        requestTypes={[{ id: "request-type-1", labelAr: "مبيعات", labelEn: "Sales" }]}
        submissionMode="preview"
      />
    );

    for (const label of [
      labels.fullName,
      labels.companyName,
      labels.email,
      labels.phone,
      labels.country,
      labels.city,
      labels.requestType,
      labels.message,
      labels.attachment,
      labels.submit
    ]) {
      expect(markup).toContain(label);
    }
    const requestType = markup.indexOf('name="requestTypeId"');
    for (const field of ["fullName", "companyName", "email", "phone", "country", "city"]) {
      const position = markup.indexOf(`name="${field}"`);
      expect(position).toBeGreaterThan(-1);
      expect(position).toBeLessThan(requestType);
    }
    expect(requestType).toBeLessThan(markup.indexOf('name="message"'));
    expect(markup).toContain('maxLength="4000"');
    expect(markup).toContain("Saudi Arabia");
    expect(markup).toContain("Sales");
    expect(markup).toContain('name="requestTypeId"');
  });

  it("adds no CAPTCHA markup or provider script when CAPTCHA is disabled", () => {
    const markup = renderToStaticMarkup(
      <ServiceRequestForm
        captcha={null}
        countries={[{ code: "SA", label: "Saudi Arabia" }]}
        idPrefix="contact"
        labels={sharedDefaultServiceRequestFormLabels("en")}
        language="en"
        requestTypes={[{ id: "request-type-1", labelAr: "مبيعات", labelEn: "Sales" }]}
      />
    );

    expect(markup).not.toContain("turnstile");
    expect(markup).not.toContain("challenges.cloudflare.com");
    expect(markup).not.toContain("<script");
  });

  it("renders only a lazy CAPTCHA mount when public bootstrap enables Turnstile", () => {
    const markup = renderToStaticMarkup(
      <ServiceRequestForm
        captcha={{ action: "service_request", provider: "turnstile", siteKey: "public-key" }}
        countries={[{ code: "SA", label: "Saudi Arabia" }]}
        idPrefix="contact"
        labels={sharedDefaultServiceRequestFormLabels("en")}
        language="en"
        requestTypes={[{ id: "request-type-1", labelAr: "مبيعات", labelEn: "Sales" }]}
      />
    );

    expect(markup).toContain('data-turnstile-captcha="pending"');
    expect(markup).not.toContain("challenges.cloudflare.com");
    expect(markup).not.toContain("<script");
  });

  it("validates through the browser-safe public contract before applying the submission policy", () => {
    const source = readFileSync(new URL("./service-request-form.tsx", import.meta.url), "utf8");
    const fields = readFileSync(new URL("./ui/contact-input.tsx", import.meta.url), "utf8");
    for (const key of Object.keys(sharedDefaultServiceRequestFormLabels("en"))) {
      expect(source + fields).toContain(`labels.${key}`);
    }
    expect(source).toContain("parsePublicServiceRequest");
    expect(source).toContain("public-form-runtime");
    expect(source).toContain("public-form-api-client");
    expect(source).not.toContain("publicServiceRequestSchema");
    expect(source).not.toContain('from "../lib/api-client"');
    expect(source.indexOf("parsePublicServiceRequest")).toBeLessThan(
      source.indexOf("await runServiceRequestSubmission")
    );
    expect(source).toContain("submissionMode");
    expect(source).toContain("TurnstileCaptchaIsland");
    expect(source).not.toContain("challenges.cloudflare.com");
    expect(source).not.toContain('from "./turnstile-captcha.client"');
  });

  it("defines readable autofill, validation, success, error, and disabled color states", () => {
    const css = readFileSync(
      new URL("../styles/service-request-controls.css", import.meta.url),
      "utf8"
    );
    expect(css).toContain(":-webkit-autofill");
    expect(css).toContain(":autofill");
    expect(css).toContain("-webkit-text-fill-color: var(--color-text-primary)");
    expect(css).toContain("color: var(--color-danger)");
    expect(css).toContain("background: var(--color-success-surface)");
    expect(css).toContain("background: var(--color-danger-surface)");
    expect(css).toContain("color: var(--color-text-disabled)");
  });
});
