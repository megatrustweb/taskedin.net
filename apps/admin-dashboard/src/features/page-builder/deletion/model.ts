export type DeletionKind = "page" | "featureCategory" | "blogCategory" | "blogTag";
export type DeletionMode = "delete" | "move" | "unassign" | "cascade";
export type DeletionTarget = { kind: DeletionKind; id: string };
export type Destination = {
  id: string;
  kind: string;
  pageId?: string | null;
  titleAr: string;
  titleEn: string;
  status?: string;
};
export type DeletionReview = DeletionTarget & {
  token: string;
  assigned: Destination[];
  blockers: Destination[];
  cascadeBlockers: Destination[];
  canDelete: boolean;
  canCascade: boolean;
};
export type Replacement = { value: string; label: string; detail?: string };
export type DeletionRequest = DeletionTarget & {
  token: string;
  mode: DeletionMode;
  targetId?: string;
};
export type DeletionChoice = { mode?: DeletionMode; targetId?: string; acknowledged?: boolean };

export function validatesReview(target: DeletionTarget, review: DeletionReview) {
  return Boolean(
    review &&
    target.id === review.id &&
    target.kind === review.kind &&
    typeof review.token === "string" &&
    review.token.trim() &&
    typeof review.canDelete === "boolean" &&
    typeof review.canCascade === "boolean" &&
    [review.assigned, review.blockers, review.cascadeBlockers].every(
      (list) =>
        Array.isArray(list) &&
        list.every(
          (entry) =>
            entry &&
            typeof entry.id === "string" &&
            typeof entry.kind === "string" &&
            typeof entry.titleAr === "string" &&
            typeof entry.titleEn === "string"
        )
    )
  );
}

export function canRemoveAssigned(review: DeletionReview) {
  return review.canCascade && !review.cascadeBlockers.length;
}

// The versioned server review owns the entire mutation. Never submit row IDs from a filtered list.
export function deletionRequest(
  review: DeletionReview,
  choice: DeletionChoice,
  options: readonly Replacement[]
): DeletionRequest | undefined {
  if (!review.canDelete || review.blockers.length || !choice.acknowledged || !review.token.trim())
    return;
  const { id, kind, token } = review;
  if (kind === "page" || review.assigned.length === 0) {
    if (!choice.mode && review.assigned.length === 0) return { id, kind, token, mode: "delete" };
    return;
  }
  const { mode, targetId } = choice;
  if (
    mode === "move" &&
    targetId &&
    targetId !== id &&
    options.some((option) => option.value === targetId)
  )
    return { id, kind, token, mode, targetId };
  if (mode === "unassign" || (mode === "cascade" && canRemoveAssigned(review)))
    return { id, kind, token, mode };
}
