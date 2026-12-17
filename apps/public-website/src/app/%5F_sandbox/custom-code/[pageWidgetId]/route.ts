import { randomBytes } from "node:crypto";

import {
  buildCustomCodeDocument,
  sanitizeCustomCodeCssForRender,
  sanitizeCustomCodeHtmlForRender
} from "@taskedin/cms-page-builder-engine";

import {
  getPublicBootstrap,
  getPublicCustomCodeSource,
  PublicApiError
} from "../../../../lib/api-client";
import { projectCustomCodeTheme } from "../../../../lib/custom-code-theme";
import { customCodeDocumentResponse, customCodeFailureResponse } from "../custom-code-response";

type CustomCodeRouteContext = {
  params: Promise<{ pageWidgetId: string }>;
};

const uuidV4Pattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function GET(request: Request, context: CustomCodeRouteContext): Promise<Response> {
  const nonce = randomBytes(24).toString("base64url");
  const url = new URL(request.url);
  const { pageWidgetId } = await context.params;
  const languageValue = url.searchParams.get("language");
  const failureLanguage = languageValue === "ar" ? "ar" : "en";
  const instanceToken = url.searchParams.get("instance");

  if (!isValidRequest(url.searchParams, pageWidgetId, languageValue, instanceToken)) {
    return customCodeFailureResponse(404, failureLanguage, nonce);
  }

  const language = languageValue as "ar" | "en";
  try {
    const source = await getPublicCustomCodeSource(pageWidgetId, language);
    if (
      sanitizeCustomCodeHtmlForRender(source.html) !== source.html ||
      sanitizeCustomCodeCssForRender(source.css) !== source.css
    ) {
      return customCodeFailureResponse(503, language, nonce);
    }
    const bootstrap = await getPublicBootstrap();
    const document = buildCustomCodeDocument({
      language,
      direction: language === "ar" ? "rtl" : "ltr",
      content: {
        version: 1,
        html: source.html,
        frameTitle: source.frameTitle
      },
      config: {
        version: 1,
        css: source.css,
        javascript: source.javascript,
        javascriptEnabled: source.javascriptEnabled,
        frame: source.frame
      },
      executeJavaScript: source.javascriptEnabled,
      nonce,
      instanceToken: instanceToken as string,
      themeTokens: projectCustomCodeTheme(bootstrap.theme, language),
      diagnosticsEnabled: false
    });
    return customCodeDocumentResponse(document, nonce);
  } catch (error) {
    if (error instanceof PublicApiError && error.status === 404) {
      return customCodeFailureResponse(404, language, nonce);
    }
    return customCodeFailureResponse(503, language, nonce);
  }
}

function isValidRequest(
  searchParams: URLSearchParams,
  pageWidgetId: string,
  language: string | null,
  instanceToken: string | null
): boolean {
  if ([...searchParams.keys()].some((key) => key !== "language" && key !== "instance")) {
    return false;
  }
  return (
    searchParams.getAll("language").length === 1 &&
    searchParams.getAll("instance").length === 1 &&
    uuidV4Pattern.test(pageWidgetId) &&
    (language === "ar" || language === "en") &&
    typeof instanceToken === "string" &&
    uuidV4Pattern.test(instanceToken)
  );
}
