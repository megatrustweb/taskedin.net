import type { BlogPost } from "../../lib/types";

const maximumSelectedBlogPosts = 3;

export function normalizeSelectedBlogPostIds(
  values: readonly unknown[],
  posts: readonly Pick<BlogPost, "id">[]
) {
  const availableIds = new Set(posts.map(({ id }) => id));
  const selected: string[] = [];
  for (const value of values) {
    if (typeof value !== "string") continue;
    const candidate = value.trim();
    if (!availableIds.has(candidate) || selected.includes(candidate)) continue;
    selected.push(candidate);
    if (selected.length === maximumSelectedBlogPosts) break;
  }
  return selected;
}

export function toggleSelectedBlogPost(selected: readonly string[], postId: string) {
  if (selected.includes(postId)) return selected.filter((id) => id !== postId);
  if (selected.length >= maximumSelectedBlogPosts) return [...selected];
  return [...selected, postId];
}

export function moveSelectedBlogPost(
  selected: readonly string[],
  fromIndex: number,
  toIndex: number
) {
  if (
    fromIndex < 0 ||
    fromIndex >= selected.length ||
    toIndex < 0 ||
    toIndex >= selected.length ||
    fromIndex === toIndex
  ) {
    return [...selected];
  }
  const next = [...selected];
  const [moved] = next.splice(fromIndex, 1);
  if (moved) next.splice(toIndex, 0, moved);
  return next;
}
