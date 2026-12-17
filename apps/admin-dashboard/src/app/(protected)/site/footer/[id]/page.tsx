import { MainFooterEditor } from "../../../../../features/site-structure/footer/main-footer-editor";

// Open a bookmarked section inside the full footer so its position stays visible.
export default async function Page({ params }: Readonly<{ params: Promise<{ id: string }> }>) {
  const { id } = await params;
  return <MainFooterEditor initialSectionId={id} />;
}
