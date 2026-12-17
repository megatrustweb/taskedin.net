import { MainHeaderEditor } from "../../../../../features/site-structure/header/main-header-editor";

// Only a single supported language can override the header editor's initial locale.
export default async function HeaderEditorPage({
  searchParams
}: Readonly<{ searchParams: Promise<{ language?: string | string[] }> }>) {
  const { language } = await searchParams;
  return (
    <MainHeaderEditor
      initialLanguage={language === "ar" || language === "en" ? language : undefined}
    />
  );
}
