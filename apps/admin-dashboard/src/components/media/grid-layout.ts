// Prefer whole rows while keeping thumbnails legible and the last page at the same scale.
export function mediaColumns(pageSize: number, width: number, gap: number) {
  if (width <= 0 || pageSize <= 0) return 1;
  // A 1,407px content area fits five 272px cards or seven 191px cards.
  // Allow both so a 20-item page can use four full rows.
  const min = Math.ceil((width + gap) / (280 + gap));
  const max = Math.max(1, Math.floor((width + gap) / (146 + gap)));
  let columns = max;
  let best = Infinity;
  for (let n = min; n <= max; n++) {
    const emptySlots = (n - (pageSize % n)) % n;
    const cardWidth = (width + gap) / n - gap;
    const score = emptySlots * 100 + Math.abs(cardWidth - 192);
    if (score < best) {
      columns = n;
      best = score;
    }
  }
  return columns;
}
