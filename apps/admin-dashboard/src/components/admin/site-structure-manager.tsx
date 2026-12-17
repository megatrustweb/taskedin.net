"use client";

import { StructureListPage } from "../../features/site-structure/structure-list-page";
import type { LocalizedFieldLanguage } from "../localized-field";

export function NavigationManager({
  editorLanguage
}: Readonly<{ editorLanguage?: LocalizedFieldLanguage }>) {
  return <StructureListPage kind="navigation" editorLanguage={editorLanguage} />;
}

export function FooterManager() {
  return <StructureListPage kind="footer" />;
}
