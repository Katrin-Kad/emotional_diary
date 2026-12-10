import { useState } from 'react';
import { Card } from '../../../../components/ui';
import type { StatsDay } from '../../../../shared/api/stats/statsApi';
import { displayDay, shiftDay } from '../../../../shared/helpers/diaryDates';
import { EMOTIONS } from '../../../../shared/helpers/emotions';
import { emotionGradient, entryWord } from '../statsDisplay';
import shared from '../Stats.module.css';
import styles from './WeekChart.module.css';

export default function WeekChart({ days }: { days: StatsDay[] }) {
  const [pickedDay, setPickedDay] = useState<string>();
  const maximum = Math.max(1, ...days.map(({ entries }) => entries));
  const firstDay = days[0]?.date;
  const byDate = new Map(days.map((day) => [day.date, day]));
  const columns = firstDay ? Array.from({ length: 7 }, (_, index) => {
    const date = shiftDay(firstDay, index);
    const day = byDate.get(date);
    const entries = day?.entries ?? 0;
    const emotions = day && 'emotions' in day ? day.emotions : null;
    const segments = EMOTIONS.flatMap(({ id, label }) => {
      const count = emotions?.[id] ?? 0;
      return count ? [{ id, label, count }] : [];
    });
    const withoutEmotion = entries - segments.reduce((total, { count }) => total + count, 0);
    const labels = segments.map(({ label, count }) => `${label} — ${count}`);
    if (withoutEmotion > 0) labels.push(`Без эмоции — ${withoutEmotion}`);
    const description = [`${displayDay(date, { day: 'numeric', month: 'long' })} · ${entries} ${entryWord(entries)}`, ...labels].join('. ');
    return { date, entries, segments, withoutEmotion, description };
  }) : [];
  const displayedDay = columns.find(({ date }) => date === pickedDay);
  return (
    <Card className={shared.card} role="region" aria-label="Эмоции по дням">
      <div>
        <h2 className={shared.title}>Эмоции по дням</h2>
        <p className={shared.muted}>Высота — сколько записей за день, цвета — доли эмоций</p>
      </div>
      {columns.length > 0 && (
        <ol className={styles.chart}>
          {columns.map(({ date, entries, segments, withoutEmotion, description }) => (
            <li key={date}>
              <button type="button" className={styles.column} aria-label={description} title={description}
                aria-pressed={pickedDay === date} onClick={() => setPickedDay(pickedDay === date ? undefined : date)}>
                <div className={styles.plot}>
                  <div className={styles.bar} style={{ height: entries / maximum * 100 + '%' }}
                    aria-hidden="true">
                    {segments.map(({ id, count }) => (
                      <span key={id} style={{ flex: count, backgroundImage: emotionGradient(id) }} />
                    ))}
                    {withoutEmotion > 0 && <span style={{ flex: withoutEmotion }} />}
                  </div>
                  <span className={styles.total}>{entries}</span>
                </div>
                <time dateTime={date}>{displayDay(date, { weekday: 'short' })}</time>
              </button>
            </li>
          ))}
        </ol>
      )}
      {displayedDay && <p className={styles.description} aria-live="polite">{displayedDay.description}</p>}
    </Card>
  );
}
