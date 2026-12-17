import { redirect } from "next/navigation";

// Scheduled posts share the blog list. This legacy link opens it without a status filter.
export default function FormerCollectionRoute() {
  redirect("/blogs");
}
