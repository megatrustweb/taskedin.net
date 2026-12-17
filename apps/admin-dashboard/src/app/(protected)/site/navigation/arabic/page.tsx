import { NavigationManager } from "../../../../../components/admin/site-structure-manager";

// Carry the Arabic editing preference from the navigation list into the header editor.
export default function ArabicNavigationPage() {
  return <NavigationManager editorLanguage="ar" />;
}
