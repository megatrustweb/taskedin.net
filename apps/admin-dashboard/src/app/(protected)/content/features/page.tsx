import { redirect } from "next/navigation";

// Feature detail pages replace the former standalone feature collection.
export default function FormerCollectionRoute() {
  redirect("/features");
}
