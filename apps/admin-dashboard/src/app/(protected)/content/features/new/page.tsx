import { redirect } from "next/navigation";

// The feature creation flow now collects page fields and card metadata together.
export default function FormerCollectionRoute() {
  redirect("/features/new");
}
