const message = 'Как прошёл день? Можно записать пару слов';
const pad = (value: number) => String(value).padStart(2, '0');

function foldLine(line: string) {
  const utf8 = new TextEncoder();
  let folded = '';
  let bytes = 0;
  for (const char of line) {
    const size = utf8.encode(char).length;
    if (bytes + size > 75) {
      folded += '\r\n ';
      bytes = 1;
    }
    folded += char;
    bytes += size;
  }
  return folded;
}

export function reminderCalendar(time: string, now: Date, id: string) {
  const [hours, minutes] = time.split(':').map(Number);
  const start = new Date(now);
  start.setHours(hours, minutes, 0, 0);
  if (start <= now) start.setDate(start.getDate() + 1);
  // A floating time keeps the chosen hour in the calendar's local time zone.
  const day = start.getFullYear() + pad(start.getMonth() + 1) + pad(start.getDate());
  const timestamp = now.toISOString().replace(/[-:]|\.\d{3}/g, '');

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Affecta//Diary Reminders//RU',
    'BEGIN:VEVENT',
    'UID:' + id + '@affecta',
    'DTSTAMP:' + timestamp,
    'DTSTART:' + day + 'T' + pad(hours) + pad(minutes) + '00',
    'DURATION:PT5M',
    'RRULE:FREQ=DAILY',
    'TRANSP:TRANSPARENT',
    'SUMMARY:' + message,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:PT0M',
    'DESCRIPTION:' + message,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
    '',
  ].map(foldLine).join('\r\n');
}

export function downloadReminderCalendar(time: string) {
  const id = crypto.getRandomValues(new Uint32Array(4)).join('-');
  const content = reminderCalendar(time, new Date(), id);
  const url = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'affecta-reminder.ics';
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
