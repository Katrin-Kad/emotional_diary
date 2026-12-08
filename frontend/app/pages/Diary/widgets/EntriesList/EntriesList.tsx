import { useState, type CSSProperties } from 'react';
import { IconArrowRight, IconBook, IconCheck, IconPencil } from '@tabler/icons-react';
import { Button, Card, EmotionChip } from '../../../../components/ui';
import { getEmotion } from '../../../../shared/helpers/emotions';
import { useGetEntriesQuery, type Entry } from '../../../../shared/api/entries/entriesApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import { displayDay, displayHistoryTimestamp, displayTime } from '../../diaryDates';
import styles from './EntriesList.module.css';

interface EntriesListProps {
  date: string | null;
  today: string;
  timezone: string;
  onShowAll: () => void;
  onShowToday: () => void;
  onSelect: (entry: Entry, refine: boolean) => void;
}

function recordCount(count: number) {
  const form = new Intl.PluralRules('ru').select(count);
  return `${count} ${form === 'one' ? 'запись' : form === 'few' ? 'записи' : 'записей'}`;
}

export default function EntriesList({ date, today, timezone, onShowAll, onShowToday, onSelect }: EntriesListProps) {
  const [page, setPage] = useState(1);
  const { currentData, isFetching, error } = useGetEntriesQuery({ page, limit: 10, date: date ?? undefined });
  const entries = currentData?.data ?? [];
  const total = currentData?.pagination.total ?? 0;
  const totalPages = Math.ceil(total / 10);
  const isToday = date === today;

  return (
    <section className={styles.list} aria-labelledby="diary-entries">
      <div className={styles.header}>
        <div>
          <h2 id="diary-entries">{isToday ? 'Сегодня' : date ? displayDay(date, { day: 'numeric', month: 'long' }) : 'Все записи'}</h2>
          {total > 0 && <span className={styles.count}>{recordCount(total)}</span>}
        </div>
        <button type="button" className={styles.all} onClick={date ? onShowAll : onShowToday}>
          {date ? 'Все записи' : 'Сегодня'} <IconArrowRight size={16} aria-hidden="true" />
        </button>
      </div>
      {isFetching && !currentData ? (
        <p role="status">Загрузка…</p>
      ) : error ? (
        <p className="error" role="alert">{getApiErrorMessage(error)}</p>
      ) : entries.length === 0 ? (
        <Card className={styles.empty}>
          <p>{isToday ? 'Сегодня пока пусто. Как прошёл день?' : 'За этот день записей нет.'}</p>
        </Card>
      ) : entries.map((entry) => {
        const confirmed = entry.confirm === 'yes' || entry.confirm === 'own';
        const color = entry.emotion ? getEmotion(entry.emotion).color : 'var(--line)';
        const createdAt = new Date(entry.createdAt);
        const timestamp = date === null ? displayHistoryTimestamp(createdAt, timezone, today) : displayTime(createdAt, timezone);
        return (
          <Card key={entry.id} className={styles.entry} style={{ '--entry-color': color } as CSSProperties}>
            <div className={styles.body}>
              <div className={styles.entryHeader}>
                <div className={styles.labels}>
                  {entry.emotion && <EmotionChip emotion={entry.emotion} />}
                  {entry.tags.map((tag) => <span key={tag} className={styles.tag}>{tag}</span>)}
                  <time dateTime={entry.createdAt}>{timestamp}</time>
                </div>
                <button type="button" className={styles.edit} aria-label="Уточнить эмоцию" onClick={() => onSelect(entry, true)}>
                  <IconPencil size={17} aria-hidden="true" />
                </button>
              </div>
              <button type="button" aria-label="Открыть запись" className={`${styles.text} ym-hide-content`} onClick={() => onSelect(entry, false)}>
                {entry.text}
              </button>
              <div className={styles.actions}>
                {confirmed ? (
                  <span className={styles.confirmed}><IconCheck size={15} aria-hidden="true" />Подтверждено</span>
                ) : (
                  <span className={styles.inferred}>
                    {entry.emotion ? 'Определено автоматически' : 'Эмоция не выбрана'} ·
                    <button className={styles.link} type="button" onClick={() => onSelect(entry, true)}>уточнить</button>
                  </span>
                )}
                <button type="button" className={styles.advice} disabled={!entry.advice && !entry.recommendation} onClick={() => onSelect(entry, false)}>
                  <IconBook size={15} aria-hidden="true" /> Совет
                </button>
              </div>
            </div>
          </Card>
        );
      })}
      {totalPages > 1 && (
        <nav className={styles.pagination} aria-label="Страницы записей">
          <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Назад</Button>
          <span>{page} / {totalPages}</span>
          <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Дальше</Button>
        </nav>
      )}
    </section>
  );
}
