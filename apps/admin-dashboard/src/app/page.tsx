import { redirect } from "next/navigation";

// Start Admin sessions at the dashboard, whose protected layout checks authentication.
export default function HomePage() {
  redirect("/dashboard");
}
