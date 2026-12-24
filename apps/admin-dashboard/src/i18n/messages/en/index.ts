import { enCustomCodeMessages } from "./custom-code";
import { enAuthMessages } from "./auth";
import { enCommonMessages } from "./common";
import { enContentMessages } from "./content";
import { enDashboardMessages } from "./dashboard";
import { enFormsOdooMessages } from "./forms-odoo";
import { enRequestInboxMessages } from "../../request-inbox-messages";
import { enRequestTypeMessages } from "../request-type-messages";
import { enMediaMessages } from "./media";
import { enPagesMessages } from "./pages";
import { enPageBuilderMessages } from "./page-builder";
import { enPopupsMessages } from "./popups";
import { enPricingMessages } from "./pricing";
import { enQuoteMessages } from "./quotes";
import { enShellMessages } from "./shell";
import { enSiteAdminSystemMessages } from "./site-admin-system";
import { enSystemAccessMessages } from "./system-access";
import { enWidgetsMessages } from "./widgets";
import { enBackgroundMessages } from "./section-background";
import { enSiteStructureMessages } from "./site-structure";

import { enSmtpMessages } from "./smtp";
import { enConnectionMessages } from "./odoo-connection";
export const enMessages = {
  ...enConnectionMessages,
  ...enSmtpMessages,
  ...enSystemAccessMessages,
  ...enBackgroundMessages,
  ...enSiteStructureMessages,
  ...enCustomCodeMessages,
  ...enCommonMessages,
  ...enContentMessages,
  ...enDashboardMessages,
  ...enFormsOdooMessages,
  ...enRequestInboxMessages,
  ...enRequestTypeMessages,
  ...enMediaMessages,
  ...enPagesMessages,
  ...enPageBuilderMessages,
  ...enPopupsMessages,
  ...enPricingMessages,
  ...enQuoteMessages,
  ...enShellMessages,
  ...enSiteAdminSystemMessages,
  ...enAuthMessages,
  ...enWidgetsMessages
} as const;
