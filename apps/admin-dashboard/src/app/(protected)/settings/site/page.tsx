import { GeneralPage } from "../../../../features/general/general-page";

// Keep /settings/site and /general/site on the same editor for domains and routing.
export default function Page() {
  return <GeneralPage tab="site" />;
}
