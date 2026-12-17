import { defaultPublicHeaderConfig, defaultPublicTheme } from "@taskedin/shared-types-validation";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PublicPageRenderer } from "../../components/public-page-renderer";
import { preloadContactServiceRequestIsland } from "../../components/widgets/contact-service-request-island.client";
import { emptyPublicCollections } from "../../lib/empty-public-collections";
import type { PublicBootstrap, PublicPage } from "../../lib/types";
import { captureSubmit } from "./admin-preview-state";

beforeAll(async () => {
  await preloadContactServiceRequestIsland();
});

const bootstrap: PublicBootstrap = {
  captcha: { provider: "turnstile", action: "service_request", siteKey: "public-key" },
  defaultLanguage: "en",
  externalLinks: [],
  footer: [],
  header: defaultPublicHeaderConfig,
  media: [],
  navigation: [],
  routeCatalogue: [],
  theme: defaultPublicTheme,
  validationIssues: []
};

function renderForm(legacy: boolean, kind?: "thumbnail" | "composition") {
  const key = "service_request_form";
  const page: PublicPage = {
    id: "contact",
    titleAr: "طلب",
    titleEn: "Request",
    slugAr: "request",
    slugEn: "request",
    widgets: [
      {
        id: "request",
        ordering: 0,
        contentAr: { title: "طلب" },
        contentEn: { title: "Request" },
        widgetDefinition: { id: "definition", key, nameAr: "طلب", nameEn: "Request" },
        config: legacy ? {} : { presentation: { preset: "contactServiceRequest", widgetKey: key } }
      }
    ]
  };
  const collections = emptyPublicCollections();
  collections.requestTypes = [{ id: "sales", key: "sales", labelAr: "المبيعات", labelEn: "Sales" }];
  return renderToStaticMarkup(
    <PublicPageRenderer
      bootstrap={bootstrap}
      collections={collections}
      language="en"
      page={page}
      preview={kind ? { kind } : undefined}
    />
  );
}

describe("preview form isolation", () => {
  it.each([false, true])("avoids live submission and CAPTCHA in previews (legacy=%s)", (legacy) => {
    for (const kind of ["thumbnail", "composition"] as const) {
      const markup = renderForm(legacy, kind);
      expect(markup).toContain('class="contact-form"');
      expect(markup).toContain("Sales");
      expect(markup).not.toContain("data-turnstile-captcha");
    }
    expect(renderForm(legacy)).toContain('data-turnstile-captcha="pending"');
  });

  it.each(["thumbnail", "composition", "popup"] as const)("intercepts %s submits", (mode) => {
    const event = { preventDefault: vi.fn(), stopPropagation: vi.fn() };
    captureSubmit(event, mode);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(event.stopPropagation).toHaveBeenCalledTimes(mode === "popup" ? 0 : 1);
  });
});
