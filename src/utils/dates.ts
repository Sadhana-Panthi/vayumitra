/** Local calendar date as `YYYY-MM-DD`, shifted by `offsetDays` (e.g. -1 for yesterday). */
export function getLocalIsoDate(offsetDays = 0, now = new Date()): string {
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getTodayIsoDate(now = new Date()): string {
  return getLocalIsoDate(0, now);
}

/** The ISO date before `isoDate` (`YYYY-MM-DD`), computed in local time. */
export function previousIsoDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return getLocalIsoDate(-1, new Date(y, m - 1, d));
}
