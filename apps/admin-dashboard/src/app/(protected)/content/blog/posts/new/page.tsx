import { redirect } from "next/navigation";

// Route legacy creation links through the page builder's blog template flow.
export default function FormerCollectionRoute() {
  redirect("/blogs/new");
}
