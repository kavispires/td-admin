export function parsePageValue(value: string | null, fallback: number): number {
  if (value === null) return fallback;
  const parsed = Number(value);
  return Number.isFinite(parsed) && Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

export function reconcilePage(current: number, pageSize: number, total: number): number {
  return Math.min(current, Math.max(1, Math.ceil(total / pageSize)));
}
