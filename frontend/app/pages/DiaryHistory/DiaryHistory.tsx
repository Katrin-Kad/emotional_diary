import { IconArrowLeft } from '@tabler/icons-react';
import { Link, useOutletContext, useSearchParams } from 'react-router';
import { localDate } from '../../shared/helpers/date';
import type { DiaryNavigationContext } from '../Diary/widgets/useDiary';
import HistoryDateFilters from './widgets/HistoryDateFilters/HistoryDateFilters';
import EntriesList from '../Diary/widgets/EntriesList/EntriesList';
import styles from './widgets/DiaryHistory.module.css';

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
      <HistoryDateFilters date={date} today={today} showDay={showDay} />
      <EntriesList date={date} timezone={timezone} today={today} history />
    </div>
  );
}
