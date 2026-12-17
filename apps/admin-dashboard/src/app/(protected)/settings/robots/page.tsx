import { GeneralPage } from "../../../../features/general/general-page";

// Legacy crawler settings use the same path rules and robots.txt preview as General.
export default function Page() {
  return <GeneralPage tab="robots" />;
}
