import { redirect } from "next/navigation";

// The page list in Blogs now owns the former post collection.
export default function FormerCollectionRoute() {
  redirect("/blogs");
}
