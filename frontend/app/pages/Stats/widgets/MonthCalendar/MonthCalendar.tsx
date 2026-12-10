import { useState } from 'react';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { Card } from '../../../../components/ui';
import type { StatsDay } from '../../../../shared/api/stats/statsApi';
import { displayDay, shiftDay } from '../../../../shared/helpers/diaryDates';
import { getEmotion } from '../../../../shared/helpers/emotions';
import { capitalize, emotionGradient, entryWord } from '../statsDisplay';
import shared from '../Stats.module.css';
import styles from './MonthCalendar.module.css';

const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'];

export default function MonthCalendar({ days, currentMonth }: { days: StatsDay[]; currentMonth: boolean }) {
  const months = [...new Set(days.map(({ date }) => date.slice(0, 7)))];
  const [pickedMonth, setPickedMonth] = useState<string>();
  const month = pickedMonth && months.includes(pickedMonth) ? pickedMonth : months.at(-1);
  const position = month ? months.indexOf(month) : -1;
  const start = month && month + '-01';
  const date = start ? new Date(start + 'T00:00:00Z') : null;
  const leading = date ? (date.getUTCDay() + 6) % 7 : 0;
  const size = date ? new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate() : 0;
  const byDate = new Map(days.map((day) => [day.date, day]));
  const today = currentMonth ? days.at(-1)?.date : undefined;

  return (
    <Card className={shared.card} role="region" aria-label="Календарь эмоций">
      <div className={styles.heading}>
        <div>
          <h2 className={shared.title}>{start ? capitalize(displayDay(start, { month: 'long', ...(months.length > 1 && { year: 'numeric' }) })) : 'Календарь эмоций'}</h2>
          {start && <p className={shared.muted}>Цвет дня — самая частая эмоция</p>}
        </div>
        {months.length > 1 && (
          <div className={styles.navigation}>
            <button type="button" aria-label="Предыдущий месяц" disabled={position <= 0}
              onClick={() => setPickedMonth(months[position - 1])}><IconChevronLeft size={18} /></button>
            <button type="button" aria-label="Следующий месяц" disabled={position >= months.length - 1}
              onClick={() => setPickedMonth(months[position + 1])}><IconChevronRight size={18} /></button>
          </div>
        )}
      </div>
      {start ? (
        <div className={styles.calendar}>
          {weekdays.map((day) => <span className={styles.weekday} key={day}>{day}</span>)}
          {Array.from({ length: leading }, (_, index) => <span key={'blank-' + index} aria-hidden="true" />)}
          {Array.from({ length: size }, (_, index) => {
            const day = shiftDay(start, index);
            const value = byDate.get(day);
            const emotions = value && 'topEmotions' in value ? value.topEmotions : [];
            const more = value && 'moreEmotions' in value ? value.moreEmotions : 0;
            const entries = value?.entries ?? 0;
            const title = [entries + ' ' + entryWord(entries), ...emotions.map((emotion) => getEmotion(emotion).label)].join(', ');
            return (
              <time className={styles.day} key={day} dateTime={day} title={title}
                aria-current={day === today ? 'date' : undefined} data-future={Boolean(today && day > today)}
                style={{ backgroundImage: emotions[0] ? emotionGradient(emotions[0], 33) : undefined }}>
                {index + 1}
                {!!emotions.length && (
                  <span className={styles.dots}>
                    {emotions.map((emotion) => <i key={emotion} style={{ backgroundImage: emotionGradient(emotion) }} />)}
                    {more > 0 && <b>+{more}</b>}
                  </span>
                )}
              </time>
            );
          })}
        </div>
      ) : <p className={shared.muted}>Пока нет записей.</p>}
    </Card>
  );
}
