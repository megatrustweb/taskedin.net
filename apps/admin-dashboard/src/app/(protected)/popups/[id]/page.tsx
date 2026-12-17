import { PopupEditorPage } from "../../../../features/popups/popup-editor-page";

// Use the campaign ID to load its saved content and targeting in the popup editor.
export default async function EditPopupRoute({
  params
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  return <PopupEditorPage popupId={id} />;
}
