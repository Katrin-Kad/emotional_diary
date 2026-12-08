import { useState } from 'react';
import { IconArrowRight } from '@tabler/icons-react';
import { Link, useLocation, useNavigate } from 'react-router';
import { Button, Card } from '../../../../components/ui';
import EntryListCard from './EntryListCard/EntryListCard';
import { useGetEntriesQuery, useGetEntryHistoryInfiniteQuery } from '../../../../shared/api/entries/entriesApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import { displayDay, displayHistoryTimestamp, displayTime } from '../../../../shared/helpers/diaryDates';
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
        const createdAt = new Date(entry.createdAt);
        const timestamp = history ? displayHistoryTimestamp(createdAt, timezone, today) : displayTime(createdAt, timezone);
        return (
          <EntryListCard key={entry.id} entry={entry} timestamp={timestamp} locked={locked} backState={backState}
            onOpen={(href) => navigate(href, { state: backState })} />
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
