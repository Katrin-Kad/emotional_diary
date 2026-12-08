import { IconArrowLeft, IconPencil } from '@tabler/icons-react';
import { Link } from 'react-router';
import { skipToken } from '@reduxjs/toolkit/query';
import { Card } from '../../../../components/ui';
import type { Entry } from '../../../../shared/api/entries/entriesApi';
import { useGetStrategiesQuery } from '../../../../shared/api/strategies/strategiesApi';
import { localDate } from '../../../../shared/helpers/date';
import { displayHistoryDay } from '../../../../shared/helpers/diaryDates';
import { getEmotion } from '../../../../shared/helpers/emotions';
import { useAppSelector } from '../../../../shared/store/hooks';
import AdviceCard from '../../../Diary/widgets/AdviceCard/AdviceCard';
import DeleteEntryAction from '../DeleteEntryAction/DeleteEntryAction';
import EntryEmotionForm from '../EntryEmotionForm/EntryEmotionForm';
import EntryStrategies from '../EntryStrategies/EntryStrategies';
import EntrySummary from '../EntrySummary/EntrySummary';
import styles from './EntryDetail.module.css';
import cardStyles from '../EntryCard.module.css';

interface EntryDetailProps {
  entry: Entry;
  refine: boolean;
  backTo: string;
  backLabel: string;
  backState?: { backTo: string };
  onBack: () => void;
}

export default function EntryDetail({ entry, refine, backTo, backLabel, backState, onBack }: EntryDetailProps) {
  const timezone = useAppSelector((state) => state.auth.timezone);
  const primaryTag = entry.tags[0] ?? null;
  const date = displayHistoryDay(localDate(timezone, new Date(entry.createdAt)), localDate(timezone));

  const { data: stratData } = useGetStrategiesQuery(
    !refine && entry.emotion ? { emotion: entry.emotion, tag: primaryTag } : skipToken,
  );
  const empathy = stratData?.empathy || (entry.emotion ? getEmotion(entry.emotion).empathy : null);

  return (
    <div className={styles.content}>
      <Link to={backTo} replace className={styles.backLink} onClick={(event) => {
        if (backState && event.button === 0 && !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
          event.preventDefault();
          onBack();
        }
      }}>
        <IconArrowLeft size={17} aria-hidden="true" /> {backLabel}
      </Link>
      <h1 className={styles.title}>Запись от {date}</h1>
      <EntrySummary entry={entry} timezone={timezone} sphere={stratData?.sphere} refine={refine} />

      {refine ? (
        <EntryEmotionForm entry={entry} onSaved={onBack} />
      ) : (
        <>
          <Link className={styles.backLink} to="?refine=1" replace state={backState}><IconPencil size={16} aria-hidden="true" /> Уточнить эмоцию</Link>
          {entry.advice && <AdviceCard key={entry.advice.id} advice={entry.advice} entryId={entry.id} />}
          {!entry.advice && entry.recommendation && (
            <Card className={cardStyles.record}>
              <h2>Совет</h2>
              {empathy && <p className={cardStyles.timestamp}>{empathy}</p>}
              <p>{entry.recommendation}</p>
            </Card>
          )}
          <EntryStrategies strategies={stratData?.strategies ?? []} />
          <DeleteEntryAction entryId={entry.id} onDeleted={onBack} />
        </>
      )}
    </div>
  );
}
