import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { Button, Card } from '../../../../components/ui';
import { shiftDay } from '../../../../shared/helpers/diaryDates';
import styles from './HistoryDateFilters.module.css';

interface HistoryDateFiltersProps {
  date: string | null;
  today: string;
  showDay: (value: string) => void;
}

export default function HistoryDateFilters({ date, today, showDay }: HistoryDateFiltersProps) {
  return (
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
  );
}
