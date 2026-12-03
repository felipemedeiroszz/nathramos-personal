export function moveWorkoutItem(
  items: { id: string }[],
  from: number,
  to: number,
): { id: string; order_index: number }[] {
  if (!Number.isInteger(from) || !Number.isInteger(to) || from < 0 ||
      to < 0 || from >= items.length || to >= items.length) {
    throw new Error("Posição inválida.");
  }
  const ordered = [...items];
  const [moved] = ordered.splice(from, 1);
  ordered.splice(to, 0, moved);
  return ordered.map((item, index) => ({ id: item.id, order_index: index + 1 }));
}
