import { redirect } from "next/navigation";

// The directory owns staff creation so it can refresh the list after a successful save.
export default function NewStaffPage() {
  redirect("/administration/staff?dialog=create");
}
