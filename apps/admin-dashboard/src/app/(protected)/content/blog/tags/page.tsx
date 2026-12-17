import { redirect } from "next/navigation";

// Send former tag links to the taxonomy editor used by current blog posts.
export default function FormerCollectionRoute() {
  redirect("/blogs/tags");
}
