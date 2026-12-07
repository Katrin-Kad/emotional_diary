import { localDate } from '../../shared/helpers/date';

export function shiftDay(day: string, days: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return localDate('UTC', date);
}

export function displayDay(day: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('ru-RU', { ...options, timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
}

export function displayTime(value: Date, timeZone: string) {
  return new Intl.DateTimeFormat('ru-RU', { timeZone, hour: '2-digit', minute: '2-digit' }).format(value);
}

export function greeting(value: Date, timeZone: string) {
  const hour = Number(displayTime(value, timeZone).split(':')[0]);
  if (hour < 12) return 'Доброе утро!';
  if (hour < 18) return 'Добрый день!';
  return 'Добрый вечер!';
}
