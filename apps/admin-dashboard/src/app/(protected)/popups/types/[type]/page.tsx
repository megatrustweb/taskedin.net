import { notFound } from "next/navigation";
import { PopupEditorPage } from "../../../../../features/popups/popup-editor-page";
// Only the two supported popup kinds can open the shared defaults editor.
export default async function PopupTypeDefaultsRoute({
  params
}: Readonly<{ params: Promise<{ type: string }> }>) {
  const { type } = await params;
  if (type !== "OFFER" && type !== "CONTACT_FORM") notFound();
  return <PopupEditorPage defaultKind={type} />;
}
