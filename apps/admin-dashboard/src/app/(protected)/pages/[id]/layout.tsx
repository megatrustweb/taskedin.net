import { notFound } from "next/navigation";
import type { ReactNode } from "react";

const pageIdPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export default async function PageEditorLayout({
  children,
  params
}: Readonly<{ children: ReactNode; params: Promise<{ id: string }> }>) {
  const { id } = await params;

  if (!pageIdPattern.test(id)) {
    notFound();
  }

  return children;
}
