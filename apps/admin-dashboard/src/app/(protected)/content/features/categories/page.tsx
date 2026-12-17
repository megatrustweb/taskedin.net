import { redirect } from "next/navigation";

// Keep legacy category URLs connected to the feature taxonomy.
export default function FormerCollectionRoute() {
  redirect("/features/categories");
}
