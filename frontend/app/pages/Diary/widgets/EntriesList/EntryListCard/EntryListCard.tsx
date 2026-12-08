import type { CSSProperties } from 'react';
import { IconBook, IconCheck, IconPencil } from '@tabler/icons-react';
import { Link } from 'react-router';
import { Card, EmotionChip } from '../../../../../components/ui';
import type { Entry } from '../../../../../shared/api/entries/entriesApi';
import { getEmotion } from '../../../../../shared/helpers/emotions';
import styles from '../EntriesList.module.css';

interface EntryListCardProps {
  entry: Entry;
  timestamp: string;
  locked: boolean;
  backState: { backTo: string };
  onOpen: (href: string) => void;
}

export default function EntryListCard({ entry, timestamp, locked, backState, onOpen }: EntryListCardProps) {
  const confirmed = entry.confirm === 'yes' || entry.confirm === 'own';
  const color = entry.emotion ? getEmotion(entry.emotion).color : 'var(--line)';
  const entryPath = `/diary/entries/${entry.id}`;
  const openEntry = (refine = false) => onOpen(refine ? `${entryPath}?refine=1` : entryPath);

  return (
    <Card className={styles.entry} style={{ '--entry-color': color } as CSSProperties}>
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
}
