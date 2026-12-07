import type { CSSProperties } from 'react';
import { EmotionChip } from '../../../../components/ui';
import { getEmotion } from '../../../../shared/helpers/emotions';
import { useEffect, useRef, useState } from 'react';
import { useDeleteEntryMutation, useGetEntriesQuery, type Entry } from '../../../../shared/api/entries/entriesApi';
import { getApiErrorMessage } from '../../../../shared/helpers/errors';
import styles from './EntriesList.module.css';

interface EntriesListProps {
  date: string;
  onDateChange: (date: string) => void;
  onSelect: (entry: Entry) => void;
}

export default function EntriesList({ date, onDateChange, onSelect }: EntriesListProps) {
  const [page, setPage] = useState(1);
  const dateInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setPage(1);
  }, [date]);

  const { data, isFetching, error } = useGetEntriesQuery({ page, limit: 10, date });
  const [deleteEntry] = useDeleteEntryMutation();

  const handleDelete = async (id: number) => {
    try {
      await deleteEntry(id).unwrap();
    } catch (err) {
      alert(getApiErrorMessage(err));
    }
  };

  const entries = data?.data ?? [];
  const pagination = data?.pagination ?? { page: 1, limit: 10, total: 0 };
  const totalPages = Math.ceil(pagination.total / pagination.limit);

  return (
    <>
      <div className={styles.entriesHeader}>
        <div className={styles.entriesTitle}>Ваши записи</div>
        <div className={styles.datePickerRow}>
          <span>за</span>
          <input ref={dateInputRef} type="date" value={date} onChange={(e) => onDateChange(e.target.value)} />
          <span style={{ cursor: 'pointer' }} onClick={() => dateInputRef.current?.showPicker()}>▾</span>
        </div>
      </div>

      {isFetching ? (
        <div className="spinner">Загрузка...</div>
      ) : error ? (
        <p className="error">{getApiErrorMessage(error)}</p>
      ) : entries.length === 0 ? (
        <p className="empty">Записей за этот день нет. Напиши первую!</p>
      ) : (
        <div>
          {entries.map((entry) => (
            <div
              key={entry.id}
              className={styles.entryCard}
              onClick={() => onSelect(entry)}
              style={{ cursor: 'pointer' }}
            >
              <div className={styles.entryCardHeader}>
                <div className={styles.entryTagsLine}>
                  <span>Теги:</span>
                  {entry.tags?.length
                    ? entry.tags.map((t) => (
                        <span key={t} className={styles.entryTagChip}>{t}</span>
                      ))
                    : <span>—</span>}
                </div>
                <div className={styles.entryActions}>
                  <button
                    className={styles.btnIconDelete}
                    title="Удалить"
                    onClick={(e) => { e.stopPropagation(); handleDelete(entry.id); }}
                  >
                    <img src="/assets/delete.svg" alt="Удалить" />
                  </button>
                </div>
              </div>

              <div className={`${styles.entrySituation} ym-hide-content`}>
                <span className={styles.sitLabel}>Ситуация: </span>{entry.text}
              </div>

              <div
                className={`entry-emotion-band band-${entry.emotion}`}
                style={{ '--band-color': getEmotion(entry.emotion).color } as CSSProperties}
              >
                <EmotionChip emotion={entry.emotion} />
                {entry.recommendation && (
                  <span className="entry-recommendation ym-hide-content">{entry.recommendation}</span>
                )}
                {entry.score != null && (
                  <span className="entry-score">{Math.round(entry.score * 100)}%</span>
                )}
              </div>
            </div>
          ))}

          {totalPages > 1 && (
            <div className={styles.pagination}>
              {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  className={`${styles.pageBtn} ${p === pagination.page ? styles.pageBtnActive : ''}`}
                  onClick={() => setPage(p)}
                >
                  {p}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </>
  );
}
