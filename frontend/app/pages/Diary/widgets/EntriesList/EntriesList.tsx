import { useState, type CSSProperties } from 'react';
import { IconArrowRight, IconBook, IconCheck, IconPencil } from '@tabler/icons-react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Button, Card, EmotionChip } from '../../../../components/ui';
import { getEmotion } from '../../../../shared/helpers/emotions';
import { useGetEntriesQuery, useGetEntryHistoryInfiniteQuery } from '../../../../shared/api/entries/entriesApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import { displayDay, displayHistoryTimestamp, displayTime } from '../../diaryDates';
import styles from './EntriesList.module.css';

interface EntriesListProps {
  date: string | null;
  today: string;
  timezone: string;
  history?: boolean;
  locked?: boolean;
}

function recordCount(count: number) {
  const form = new Intl.PluralRules('ru').select(count);
  return `${count} ${form === 'one' ? 'запись' : form === 'few' ? 'записи' : 'записей'}`;
}

export default function EntriesList({ date, today, timezone, history = false, locked = false }: EntriesListProps) {
  const [page, setPage] = useState(1);
  const navigate = useNavigate();
  const location = useLocation();
  const backState = { backTo: location.pathname + location.search };
  const daily = useGetEntriesQuery({ page, limit: 10, date: date ?? undefined }, { skip: history });
  const archive = useGetEntryHistoryInfiniteQuery(date, { skip: !history });
  const query = history ? archive : daily;
  const firstPage = history ? archive.currentData?.pages[0] : daily.currentData;
  const historyEntries = archive.currentData?.pages.flatMap(({ data }) => data) ?? [];
  const entries = history ? [...new Map(historyEntries.map((entry) => [entry.id, entry])).values()]
    : daily.currentData?.data ?? [];
  const total = firstPage?.pagination.total ?? 0;
  const totalPages = Math.ceil(total / 10);
  const isToday = date === today;

  return (
    <section className={styles.list} aria-labelledby="diary-entries">
      <div className={styles.header}>
        <div>
          <h2 id="diary-entries">{history ? 'Все записи' : isToday ? 'Сегодня'
            : displayDay(date ?? today, { day: 'numeric', month: 'long' })}</h2>
          {total > 0 && <span className={styles.count}>{recordCount(total)}</span>}
        </div>
        {!history && <Link className={styles.all} to="/diary/history" onClick={(event) => {
          if (locked) event.preventDefault();
        }} aria-disabled={locked}>Все записи <IconArrowRight size={16} aria-hidden="true" /></Link>}
      </div>
      {query.isFetching && !firstPage ? (
        <p role="status">Загрузка…</p>
      ) : query.error && !firstPage ? (
        <p className="error" role="alert">{getApiErrorMessage(query.error)}</p>
      ) : entries.length === 0 ? (
        <Card className={styles.empty}>
          <p>{isToday ? 'Сегодня пока пусто. Как прошёл день?' : date ? 'За этот день записей нет.' : 'Записей пока нет.'}</p>
        </Card>
      ) : entries.map((entry) => {
        const confirmed = entry.confirm === 'yes' || entry.confirm === 'own';
        const color = entry.emotion ? getEmotion(entry.emotion).color : 'var(--line)';
        const createdAt = new Date(entry.createdAt);
        const timestamp = history ? displayHistoryTimestamp(createdAt, timezone, today) : displayTime(createdAt, timezone);
        const entryPath = `/diary/entries/${entry.id}`;
        const openEntry = (refine = false) => navigate(refine ? `${entryPath}?refine=1` : entryPath, { state: backState });
        return (
          <Card key={entry.id} className={styles.entry} style={{ '--entry-color': color } as CSSProperties}>
            <div className={styles.body}>
              <div className={styles.entryHeader}>
                <div className={styles.labels}>
                  {entry.emotion && <EmotionChip emotion={entry.emotion} />}
                  {entry.tags.map((tag) => <span key={tag} className={styles.tag}>{tag}</span>)}
                  <time dateTime={entry.createdAt}>{timestamp}</time>
                </div>
                <button type="button" className={styles.edit} aria-label="Уточнить эмоцию" disabled={locked} onClick={() => openEntry(true)}>
                  <IconPencil size={17} aria-hidden="true" />
                </button>
              </div>
              <button type="button" aria-label="Открыть запись" className={`${styles.text} ym-hide-content`}
                disabled={locked} onClick={() => openEntry()}>
                {entry.text}
              </button>
              <div className={styles.actions}>
                {confirmed ? (
                  <span className={styles.confirmed}><IconCheck size={15} aria-hidden="true" />Подтверждено</span>
                ) : (
                  <span className={styles.inferred}>
                    {entry.emotion ? 'Определено автоматически' : 'Эмоция не выбрана'} ·
                    <button className={styles.link} type="button" disabled={locked} onClick={() => openEntry(true)}>уточнить</button>
                  </span>
                )}
                <div className={styles.entryLinks}>
                  <button type="button" className={styles.advice} disabled={locked || (!entry.advice && !entry.recommendation)} onClick={() => openEntry()}>
                    <IconBook size={15} aria-hidden="true" /> Совет
                  </button>
                  {locked ? <span className={styles.link}>Подробнее</span>
                    : <Link className={styles.link} to={entryPath} state={backState}>Подробнее</Link>}
                </div>
              </div>
            </div>
          </Card>
        );
      })}
      {!history && totalPages > 1 && (
        <nav className={styles.pagination} aria-label="Страницы записей">
          <Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Назад</Button>
          <span>{page} / {totalPages}</span>
          <Button variant="secondary" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Дальше</Button>
        </nav>
      )}
      {history && firstPage && query.error && <p className="error" role="alert">{getApiErrorMessage(query.error)}</p>}
      {history && archive.hasNextPage && (
        <Button className={styles.more} variant="secondary" disabled={archive.isFetching}
          onClick={() => { void archive.fetchNextPage(); }}>
          {archive.isFetchingNextPage ? 'Загрузка…' : 'Показать ещё'}
        </Button>
      )}
    </section>
  );
}
