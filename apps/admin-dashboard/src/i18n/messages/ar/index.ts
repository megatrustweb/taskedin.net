import { arCustomCodeMessages } from "./custom-code";
import { arAuthMessages } from "./auth";
import { arCommonMessages } from "./common";
import { arContentMessages } from "./content";
import { arDashboardMessages } from "./dashboard";
import { arFormsOdooMessages } from "./forms-odoo";
import { arRequestInboxMessages } from "../../request-inbox-messages";
import { arRequestTypeMessages } from "../request-type-messages";
import { arMediaMessages } from "./media";
import { arPagesMessages } from "./pages";
import { arPageBuilderMessages } from "./page-builder";
import { arPopupsMessages } from "./popups";
import { arPricingMessages } from "./pricing";
import { arQuoteMessages } from "./quotes";
import { arShellMessages } from "./shell";
import { arSiteAdminSystemMessages } from "./site-admin-system";
import { arSystemAccessMessages } from "./system-access";
import { arWidgetsMessages } from "./widgets";
import { arBackgroundMessages } from "./section-background";
import { arSiteStructureMessages } from "./site-structure";

import { arSmtpMessages } from "./smtp";
import { arConnectionMessages } from "./odoo-connection";
export const arMessages = {
  ...arConnectionMessages,
  ...arSmtpMessages,
  ...arSystemAccessMessages,
  ...arBackgroundMessages,
  ...arSiteStructureMessages,
  ...arCustomCodeMessages,
  ...arCommonMessages,
  ...arContentMessages,
  ...arDashboardMessages,
  ...arFormsOdooMessages,
  ...arRequestInboxMessages,
  ...arRequestTypeMessages,
  ...arMediaMessages,
  ...arPagesMessages,
  ...arPageBuilderMessages,
  ...arPopupsMessages,
  ...arPricingMessages,
  ...arQuoteMessages,
  ...arShellMessages,
  ...arSiteAdminSystemMessages,
  ...arAuthMessages,
  ...arWidgetsMessages
} as const;
