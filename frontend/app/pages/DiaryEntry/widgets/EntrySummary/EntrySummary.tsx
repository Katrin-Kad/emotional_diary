import { Card, EmotionChip } from '../../../../components/ui';
import type { Entry } from '../../../../shared/api/entries/entriesApi';
import { displayTime } from '../../../../shared/helpers/diaryDates';
import SaveGoodButton from '../../../Diary/widgets/GoodJar/SaveGoodButton/SaveGoodButton';
import styles from './EntrySummary.module.css';
import cardStyles from '../EntryCard.module.css';

const SPHERE_LABEL: Record<string, string> = {
  самореализация: 'сфера самореализации',
  связи: 'сфера связей',
  ресурс: 'сфера ресурса',
};

interface EntrySummaryProps {
  entry: Entry;
  timezone: string;
  sphere?: string | null;
  refine: boolean;
}

export default function EntrySummary({ entry, timezone, sphere, refine }: EntrySummaryProps) {
  const createdAt = new Date(entry.createdAt);

  return (
    <Card className={cardStyles.record}>
      <time className={cardStyles.timestamp} dateTime={entry.createdAt}>{displayTime(createdAt, timezone)}</time>
      <p className={`${styles.entryText} ym-hide-content`}>{entry.text}</p>
      <div className={styles.metadata}>
        {entry.emotion ? <EmotionChip emotion={entry.emotion} /> : <span>Эмоция не выбрана</span>}
        {entry.tags.map((tag) => <span className={styles.tag} key={tag}>{tag}</span>)}
        {sphere && <span className={styles.sphere}>{SPHERE_LABEL[sphere] || sphere}</span>}
      </div>
      {!refine && <SaveGoodButton entryId={entry.id} savedGood={entry.savedGood} />}
    </Card>
  );
}
