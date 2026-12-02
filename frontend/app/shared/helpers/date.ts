export const DEFAULT_TIMEZONE = 'Europe/Moscow';

export function localDate(timeZone: string, value = new Date()): string {
  const parts = new Intl.DateTimeFormat('en', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(value);
  const { year, month, day } = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${year}-${month}-${day}`;
}

export function monthAgo(timeZone: string): string {
  const date = new Date(`${localDate(timeZone)}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - 30);
  return localDate('UTC', date);
}
