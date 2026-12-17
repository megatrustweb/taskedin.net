import { redirect } from "next/navigation";

// New menu items are added in the header editor reached from the header list.
export default function Page() {
  redirect("/site/header");
}
