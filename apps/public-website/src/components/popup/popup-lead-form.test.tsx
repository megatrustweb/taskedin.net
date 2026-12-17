import { defaultPopupLeadFormLabels } from "@taskedin/shared-types-validation";
import { readFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { PopupLeadForm } from "./popup-lead-form";

describe("PopupLeadForm", () => {
  it("renders exactly six required fields in approved row and tab order", () => {
    const markup = renderToStaticMarkup(
      <PopupLeadForm
        context={{ mode: "preview" }}
        idPrefix="popup-lead"
        labels={defaultPopupLeadFormLabels("en")}
      />
    );
    const fields = [
      ["firstName", "given-name"],
      ["lastName", "family-name"],
      ["phone", "tel"],
      ["email", "email"],
      ["companyName", "organization"],
      ["role", "organization-title"]
    ] as const;
    let cursor = -1;
    for (const [name, autocomplete] of fields) {
      const index = markup.indexOf(`name="${name}"`);
      expect(index).toBeGreaterThan(cursor);
      cursor = index;
      expect(markup).toContain(`autoComplete="${autocomplete}"`);
    }
    expect(markup.match(/ required=""/g) ?? []).toHaveLength(6);
    expect(markup).not.toContain('name="country"');
    expect(markup).not.toContain('name="requestTypeId"');
    expect(markup).not.toContain('name="message"');
  });

  it("links localized validation and status feedback while retaining retry values", () => {
    const source = readFileSync(new URL("./popup-lead-form.tsx", import.meta.url), "utf8");
    expect(source).toContain("parsePopupLeadFields");
    expect(source).toContain("public-form-runtime");
    expect(source).toContain("public-form-api-client");
    expect(source).not.toContain("popupLeadFieldsSchema");
    expect(source).not.toContain('from "../../lib/api-client"');
    expect(source).toContain("aria-describedby");
    expect(source).toContain("setCustomValidity");
    expect(source).toContain("focus()");
    expect(source).toContain('aria-live="polite"');
    expect(source).toContain("labels.submitting");
    expect(source).toContain("form.reset()");
    expect(source).toContain("idempotencyKeyRef");
    expect(source.indexOf("form.reset()")).toBeGreaterThan(
      source.indexOf("await runPopupLeadSubmission")
    );
  });
});
