import { MainHeaderEditor } from "../../../../../features/site-structure/header/main-header-editor";

// Select the linked menu item in the main header and honor a valid language hint.
export default async function Page({
  params,
  searchParams
}: Readonly<{
  params: Promise<{ id: string }>;
  searchParams: Promise<{ language?: string | string[] }>;
}>) {
  const [{ id }, { language }] = await Promise.all([params, searchParams]);
  return (
    <MainHeaderEditor
      initialItemId={id}
      initialLanguage={language === "ar" || language === "en" ? language : undefined}
    />
  );
}
