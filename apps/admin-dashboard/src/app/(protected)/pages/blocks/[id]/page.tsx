"use client";

import { useParams } from "next/navigation";

import { BlockEditorPage } from "../../../../../features/page-builder/blocks/block-editor-page";

// Changes to block defaults affect future additions. Existing page sections keep their copies.
export default function BlockDefaultsRoute() {
  const { id } = useParams<{ id: string }>();
  return <BlockEditorPage blockId={id} />;
}
