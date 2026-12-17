import { redirect } from "next/navigation";

// Return legacy creation links to the footer list, where the main editor is available.
export default function Page() {
  redirect("/site/footer");
}
