export function mirrorCells(cells: number[]) {
  if (cells.length !== 49 || !cells.every(Number.isFinite))
    throw Error("Invalid region map");
  return cells.map((_, i) => cells[i + 6 - 2 * (i % 7)]);
}

export function focusAreas(cells: number[]) {
  const ranked = cells
    .map((value, i) => ({ value, x: i % 7, y: Math.floor(i / 7) }))
    .filter((p) => p.value >= 0.55)
    .sort((a, b) => b.value - a.value);
  const picks: typeof ranked = [];
  for (const p of ranked) {
    if (
      picks.every((q) => Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)) > 1)
    )
      picks.push(p);
    if (picks.length === 3) break;
  }
  return picks.map((p) => ({
    ...p,
    id: String.fromCharCode(65 + p.x) + (p.y + 1),
  }));
}

export function photoReview(a: number[], b: number[], same: boolean) {
  const aligned = mirrorCells(b);
  const cells = same ? a.map((v, i) => (v + aligned[i]) / 2) : a;
  return { cells, areas: focusAreas(cells) };
}
