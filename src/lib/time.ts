const DAY_MS = 24 * 60 * 60 * 1000;

export function daysAgo(days: number): Date {
  return new Date(Date.now() - days * DAY_MS);
}

/** ISO dates (YYYY-MM-DD) for the last `days` days, oldest first, ending today. */
export function lastDays(days: number): string[] {
  return Array.from({ length: days }, (_, i) => daysAgo(days - 1 - i).toISOString().slice(0, 10));
}
