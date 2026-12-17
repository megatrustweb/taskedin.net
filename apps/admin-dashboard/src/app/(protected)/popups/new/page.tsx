import { PopupEditorPage } from "../../../../features/popups/popup-editor-page";

// Omitting a campaign ID starts a new popup using the editor's creation defaults.
export default function NewPopupRoute() {
  return <PopupEditorPage />;
}
