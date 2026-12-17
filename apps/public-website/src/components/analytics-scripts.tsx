import Script from "next/script";
import { analyticsEventGroup, siteGa4Id, siteGtmId } from "@taskedin/shared-types-validation";
import { AnalyticsClickBridge } from "./analytics-click-bridge.client";
import type { PublicSiteSettings } from "../lib/types";

export function AnalyticsScripts({
  nonce,
  language = "en",
  purpose = "STANDARD",
  settings
}: Readonly<{
  nonce?: string;
  language?: string;
  purpose?: string;
  settings?: PublicSiteSettings | null;
}>) {
  const mode = settings?.analyticsMode ?? "auto";
  const ga4Id = ["auto", "ga4", "both"].includes(mode)
    ? siteGa4Id.safeParse(
        settings?.ga4MeasurementId ??
          (mode === "auto" ? process.env.NEXT_PUBLIC_GA4_MEASUREMENT_ID : undefined)
      ).data
    : undefined;
  const gtmId = ["auto", "gtm", "both"].includes(mode)
    ? siteGtmId.safeParse(
        settings?.gtmContainerId ??
          (mode === "auto" ? process.env.NEXT_PUBLIC_GTM_CONTAINER_ID : undefined)
      ).data
    : undefined;

  const groups = settings?.analyticsEvents ?? analyticsEventGroup.options;
  if ((!gtmId && !ga4Id) || !groups.length || settings?.visitorNotice === "maintenance")
    return null;
  return (
    <>
      {gtmId ? (
        <>
          <Script id="taskedin-gtm" nonce={nonce} strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];window.dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});`}
          </Script>
          <Script
            async
            nonce={nonce}
            strategy="afterInteractive"
            src={`https://www.googletagmanager.com/gtm.js?id=${gtmId}`}
          />
        </>
      ) : null}
      {ga4Id ? (
        <>
          <Script id="taskedin-ga4" nonce={nonce} strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga4Id}',{send_page_view:false,page_location:location.origin+location.pathname});`}
          </Script>
          <Script
            async
            nonce={nonce}
            src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id}`}
          />
        </>
      ) : null}
      <AnalyticsClickBridge
        ga4={!!ga4Id}
        gtm={!!gtmId}
        groups={groups}
        language={language}
        purpose={purpose}
      />
    </>
  );
}
