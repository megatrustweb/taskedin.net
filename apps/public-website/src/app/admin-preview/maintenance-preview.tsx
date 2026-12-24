import { useState } from "react";
import type { MaintenanceBlockConfig } from "@taskedin/shared-types-validation";
import { MaintenanceBlock } from "../../components/maintenance/maintenance-block";
import type { PublicBootstrap, SupportedLanguage } from "../../lib/types";

export function MaintenancePreview({
  block,
  bootstrap,
  language
}: Readonly<{
  block: MaintenanceBlockConfig;
  bootstrap: PublicBootstrap;
  language: SupportedLanguage;
}>) {
  const [serverTime] = useState(() => Date.now());
  return (
    <MaintenanceBlock
      data={{ ...bootstrap, language, siteSettings: { maintenanceBlock: block } }}
      serverTime={serverTime}
    />
  );
}
