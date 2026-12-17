import { redirect } from "next/navigation";

// Preserve staff bookmarks by opening the matching edit dialog in the directory.
export default async function StaffEditorPage({
  params
}: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  redirect(`/administration/staff?dialog=edit&id=${encodeURIComponent(id)}`);
}
