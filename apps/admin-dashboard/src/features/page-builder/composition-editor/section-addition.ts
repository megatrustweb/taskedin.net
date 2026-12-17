import {
  featureDetailLayoutSchema,
  publicFeatureDetailSettingsSchemaByPreset,
  type FeatureDetailLayout
} from "@taskedin/shared-types-validation";
import type { SectionAddInput } from "../types";
import type {
  BlockOption,
  CompositionMutationCallbacks,
  CompositionOwner,
  SectionEditorSubject
} from "./types";

export function sectionAddInput(
  blockDefinitionId: string,
  expectedOwnerVersion: number,
  featureDetailLayout?: FeatureDetailLayout
): SectionAddInput {
  return {
    blockDefinitionId,
    expectedOwnerVersion,
    ...(featureDetailLayout && { featureDetailLayout })
  };
}

export function hasMixedFeatureLayouts(
  purpose: CompositionOwner["purpose"],
  sections: readonly Pick<SectionEditorSubject, "blockKey" | "status" | "config">[]
) {
  if (purpose !== "FEATURE_DETAIL") return false;
  const layouts = new Set<FeatureDetailLayout>();
  for (const { status, blockKey, config } of sections) {
    if (status !== "ACTIVE" || !blockKey.startsWith("feature_detail.")) continue;
    const presentation = config.presentation;
    if (
      !presentation ||
      typeof presentation !== "object" ||
      Array.isArray(presentation) ||
      typeof presentation.preset !== "string" ||
      !Object.hasOwn(publicFeatureDetailSettingsSchemaByPreset, presentation.preset)
    )
      continue;
    const layout = featureDetailLayoutSchema.safeParse(config.featureDetailLayout);
    if (layout.success) layouts.add(layout.data);
    if (layouts.size > 1) return true;
  }
  return false;
}

export function selectedFeatureLayouts(
  mixed: boolean,
  blocks: readonly Pick<BlockOption, "id" | "key">[],
  selection: ReadonlySet<string>,
  layout: string
) {
  if (!mixed) return undefined;
  const features = blocks.filter(
    ({ id, key }) => selection.has(id) && key.startsWith("feature_detail.")
  );
  if (!features.length) return undefined;
  const parsed = featureDetailLayoutSchema.safeParse(layout);
  if (!parsed.success) return "required";
  return new Map(features.map(({ id }) => [id, parsed.data] as const));
}

export async function addSelection(
  {
    onAdd,
    onAddMany,
    onAddBefore
  }: Pick<CompositionMutationCallbacks, "onAdd" | "onAddMany" | "onAddBefore">,
  ids: string[],
  beforeId?: string,
  layouts?: ReadonlyMap<string, FeatureDetailLayout>
) {
  if (beforeId && onAddBefore && ids[0]) {
    await onAddBefore(ids[0], beforeId, layouts?.get(ids[0]));
  } else if (ids.length > 1 && onAddMany) {
    await onAddMany(ids, layouts);
  } else if (onAdd) {
    for (const id of ids) await onAdd(id, layouts?.get(id));
  }
}
