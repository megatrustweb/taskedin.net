type BlogHrefQuery = { q?: string; category?: string; tag?: string; page?: number };

export function blogQueryHref(basePath: string, query: BlogHrefQuery) {
  const search = new URLSearchParams();
  if (query.q?.trim()) search.set("q", query.q.trim());
  if (query.category?.trim()) search.set("category", query.category.trim());
  if (query.tag?.trim()) search.set("tag", query.tag.trim());
  if (query.page && query.page > 1) search.set("page", String(query.page));
  const serialized = search.toString();
  return serialized ? `${basePath}?${serialized}` : basePath;
}
