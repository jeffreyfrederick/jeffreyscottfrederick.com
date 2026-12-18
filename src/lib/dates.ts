const ordinal = (n: number) => {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  return `${n}${({ 1: 'st', 2: 'nd', 3: 'rd' } as Record<number, string>)[n % 10] ?? 'th'}`;
};

/** "Tuesday, December 8th" — the day line used in the design. Dates are treated as UTC calendar days. */
export function formatDay(date: Date): string {
  const weekday = date.toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
  const month = date.toLocaleDateString('en-US', { month: 'long', timeZone: 'UTC' });
  return `${weekday}, ${month} ${ordinal(date.getUTCDate())}`;
}

/** YYYY-MM-DD for <time datetime>. */
export const isoDay = (date: Date) => date.toISOString().slice(0, 10);

/** MM-DD-YY, e.g. "12-16-26". Dates are treated as UTC calendar days. */
export function formatShortDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}-${pad(date.getUTCFullYear() % 100)}`;
}
