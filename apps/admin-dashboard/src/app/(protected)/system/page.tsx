import { redirect } from "next/navigation";
// Make service health the default destination for links to the System section.
export default function SystemIndex() {
  redirect("/system/overview");
}
