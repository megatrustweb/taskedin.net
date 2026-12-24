import type { FeatureDetailLayout, PublicMedia } from "@taskedin/shared-types-validation";
import type {
  CompositionEditorProps,
  CompositionState,
  CompositionMutationCallbacks,
  SectionEditorSubject
} from "./types";
import type { useCompositionHistory } from "./use-composition-history";
import { duplicateRow, newBlock } from "./local-sections";
import { addSelection } from "./section-addition";
export function sectionActions({
  pageSave,
  owner,
  onDuplicate,
  onReorder,
  blockSource,
  state,
  run,
  additions,
  history,
  previewImage
}: Pick<
  CompositionEditorProps,
  "pageSave" | "owner" | "onDuplicate" | "onReorder" | "blockSource"
> & {
  state: CompositionState;
  run: (id: string, action: () => Promise<void>) => Promise<boolean>;
  additions: CompositionMutationCallbacks;
  history: ReturnType<typeof useCompositionHistory>;
  previewImage: (media: PublicMedia) => void;
}) {
  function duplicate(section: SectionEditorSubject) {
    if (!pageSave)
      return onDuplicate && void history.structure(section.id, () => onDuplicate(section));
    const rows = [...state.sections];
    const copy = duplicateRow({ ...section, ...state.drafts[section.id] });
    rows.splice(rows.findIndex((r) => r.id === section.id) + 1, 0, copy);
    history.stageRows(rows, copy.id);
  }

  const reorder = async (order: { id: string; ordering: number }[], active: string) => {
    if (!pageSave) return history.structure("reorder", () => onReorder!(order), active);
    history.stageRows(
      order.map(({ id }) => state.sections.find((s) => s.id === id)!),
      active
    );
    return true;
  };
  const add = (
    ids: string[],
    layouts?: ReadonlyMap<string, FeatureDetailLayout>,
    beforeId?: string
  ) =>
    pageSave
      ? run("new", async () => {
          const blocks = await Promise.all(ids.map((id) => blockSource!.block(id)));
          const rows = [...state.sections];
          const items = blocks.map((block) =>
            newBlock(owner, pageSave.kind ?? "page", block, rows, layouts?.get(block.id))
          );
          const index = rows.findIndex((row) => row.id === beforeId);
          rows.splice(index < 0 ? rows.length : index, 0, ...items);
          blocks.flatMap((block) => block.previewMedia).forEach(previewImage);
          history.stageRows(rows, items[0].id);
        })
      : history.structure("new", () => addSelection(additions, ids, beforeId, layouts));
  return { add, reorder, duplicate };
}
