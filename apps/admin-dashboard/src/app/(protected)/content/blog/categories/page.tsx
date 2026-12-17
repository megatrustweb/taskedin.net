import { redirect } from "next/navigation";

// Keep old category bookmarks working after the move to the blog workspace.
export default function FormerCollectionRoute() {
  redirect("/blogs/categories");
}
