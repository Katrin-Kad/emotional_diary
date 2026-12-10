import { Segmented } from '../../../../components/ui';
import type { StatsDay, StatsPeriod } from '../../../../shared/api/stats/statsApi';
import { displayDay } from '../../../../shared/helpers/diaryDates';
import styles from './StatsHeading.module.css';

const periods = [
  { value: 'week', label: 'Неделя' },
  { value: 'month', label: 'Месяц' },
  { value: 'all', label: 'Всё время' },
] as const;

function dateRange(days: StatsDay[]) {
  const first = days[0]?.date;
  const last = days.at(-1)?.date;
  if (!first || !last) return null;

  const end = displayDay(last, { day: 'numeric', month: 'long', year: 'numeric' }).replace(/\sг\.$/u, '');
  if (first === last) return end;
  const sameMonth = first.slice(0, 7) === last.slice(0, 7);
  const sameYear = first.slice(0, 4) === last.slice(0, 4);
  const start = displayDay(first, {
    day: 'numeric',
    ...(!sameMonth && { month: 'long' }),
    ...(!sameYear && { year: 'numeric' }),
  });
  return start.replace(/\sг\.$/u, '') + '–' + end;
}

export default function StatsHeading({ period, days, onChange }: {
  period: StatsPeriod;
  days?: StatsDay[];
  onChange: (period: StatsPeriod) => void;
}) {
  const range = days && dateRange(days);
  return (
    <header className={styles.heading}>
      <div>
        {range && <p className={styles.range}>{range}</p>}
        <h1>Аналитика</h1>
      </div>
      <Segmented label="Период аналитики" options={periods} value={period} onChange={(value) => {
        const choice = periods.find((option) => option.value === value);
        if (choice) onChange(choice.value);
      }} />
    </header>
  );
}
