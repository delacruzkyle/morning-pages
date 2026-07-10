function toISODate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export interface Week {
  start: string;
  end: string;
}

export function buildWeeks(minDate: string, maxDate: string): Week[] {
  const weeks: Week[] = [];
  const cursor = new Date(`${minDate}T00:00:00Z`);
  const end = new Date(`${maxDate}T00:00:00Z`);

  while (cursor <= end) {
    const weekStart = new Date(cursor);
    const weekEnd = new Date(cursor);
    weekEnd.setUTCDate(weekEnd.getUTCDate() + 6);
    weeks.push({ start: toISODate(weekStart), end: toISODate(weekEnd) });
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }

  return weeks;
}

export function dateInWeek(date: string, week: Week): boolean {
  return date >= week.start && date <= week.end;
}
