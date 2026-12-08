import { IconArrowLeft, IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { Link, useOutletContext, useSearchParams } from 'react-router';
import { Button, Card } from '../../components/ui';
import { localDate } from '../../shared/helpers/date';
import type { DiaryNavigationContext } from './Diary';
import { shiftDay } from './diaryDates';
import EntriesList from './widgets/EntriesList/EntriesList';
import styles from './DiaryHistory.module.css';

function getFilter(value: string | null, today: string) {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value > today) return null;
  const parsed = new Date(`${value}T00:00:00Z`);
  if (!Number.isFinite(parsed.getTime()) || localDate('UTC', parsed) !== value) return null;
  return value;
}

export default function DiaryHistory() {
  const { today, timezone } = useOutletContext<DiaryNavigationContext>();
  const [search, setSearch] = useSearchParams();
  const date = getFilter(search.get('date'), today);

  function showDay(value: string) {
    const next = getFilter(value, today);
    setSearch(next ? { date: next } : {});
  }

  return (
    <div className={styles.history}>
      <Link to="/diary" className={styles.back}><IconArrowLeft size={17} aria-hidden="true" /> К дневнику</Link>
      <Card className={styles.filters}>
        <div className={styles.dateControls}>
          <Button variant="small" type="button" className={styles.arrow} aria-label="Предыдущий день"
            onClick={() => showDay(shiftDay(date ?? today, -1))}>
            <IconChevronLeft size={18} aria-hidden="true" />
          </Button>
          <label className={styles.dateLabel}>Дата
            <input type="date" value={date ?? ''} max={today} onChange={(event) => showDay(event.currentTarget.value)} />
          </label>
          <Button variant="small" type="button" className={styles.arrow} aria-label="Следующий день"
            disabled={!date || date >= today} onClick={() => { if (date) showDay(shiftDay(date, 1)); }}>
            <IconChevronRight size={18} aria-hidden="true" />
          </Button>
        </div>
        <Button type="button" variant="small" disabled={!date} onClick={() => showDay('')}>Все дни</Button>
      </Card>
      <EntriesList date={date} timezone={timezone} today={today} history />
    </div>
  );
}
