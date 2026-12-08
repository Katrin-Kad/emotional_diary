import type { CSSProperties } from 'react';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { Card } from '../../../../components/ui';
import { useGetDiaryWeekQuery } from '../../../../shared/api/stats/statsApi';
import { getEmotion } from '../../../../shared/helpers/emotions';
import { displayDay, shiftDay } from '../../../../shared/helpers/diaryDates';
import styles from './DiaryWeek.module.css';

export default function DiaryWeek({ end, today, selected, onMove, onSelect }: {
  end: string;
  today: string;
  selected: string | null;
  onMove: (end: string) => void;
  onSelect: (date: string) => void;
}) {
  const { currentData, isError } = useGetDiaryWeekQuery(end);
  const days = currentData ?? Array.from({ length: 7 }, (_, index) => {
    const date = shiftDay(end, index - 6);
    return { date, emotions: [], today: date === today };
  });
  const next = shiftDay(end, 7);

  return (
    <Card className={styles.week}>
      <div className={styles.weekHeader}>
        <h2>{displayDay(end, { month: 'long', year: 'numeric' }).replace(/ г\.$/, '')}</h2>
        <div className={styles.weekButtons}>
          <button type="button" aria-label="Предыдущая неделя" onClick={() => onMove(shiftDay(end, -7))}>
            <IconChevronLeft size={18} />
          </button>
          <button type="button" aria-label="Следующая неделя" disabled={end >= today} onClick={() => onMove(next > today ? today : next)}>
            <IconChevronRight size={18} />
          </button>
        </div>
      </div>
      <ul className={styles.weekDays} aria-label="Неделя">
        {days.map(({ date, emotions, today: isToday }) => {
          const names = emotions.map((emotion) => getEmotion(emotion).label);
          const day = displayDay(date, { weekday: 'long', day: 'numeric', month: 'long' });
          return (
            <li key={date}>
              <button type="button" className={styles.weekDay} aria-current={isToday ? 'date' : undefined}
                aria-pressed={date === selected} aria-label={names.length ? `${day}, ${names.join(', ')}` : day}
                onClick={() => onSelect(date)}>
                <span className={styles.weekday}>{displayDay(date, { weekday: 'short' })}</span>
                <span className={styles.dayNumber}>{Number(date.slice(-2))}</span>
                <span className={styles.dots} aria-hidden="true">
                  {emotions.map((emotion) => (
                    <span key={emotion} style={{ '--emotion-color': getEmotion(emotion).color } as CSSProperties} />
                  ))}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {isError && <p className={styles.weekError}>Не получилось загрузить эмоции за неделю.</p>}
    </Card>
  );
}
