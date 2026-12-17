import { NavigationManager } from "../../../../../components/admin/site-structure-manager";

// Open the header editor in English from this list regardless of the Admin UI locale.
export default function EnglishNavigationPage() {
  return <NavigationManager editorLanguage="en" />;
}
