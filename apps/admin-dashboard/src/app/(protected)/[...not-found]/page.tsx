import { notFound } from "next/navigation";

// Keep unmatched Admin paths inside the protected layout when rendering the 404 view.
export default function ProtectedUnknownRoute(): never {
  notFound();
}
